/**
 * Les règles d'usage d'un composant, en lecture : l'instance de règles
 * existe-t-elle, et dit-elle les propriétés du composant ?
 *
 * Rend C43 (composant sans instance de règles, avec sa correction de sorte
 * `regles` : `creer`, ou `remplir` quand la page porte un seul conteneur au nom
 * vide ou marqué, que la correction nomme au lieu d'en poser un second) et C45 (propriété sans règle
 * `@prop`, règle sans propriété, valeur inconnue, règle probablement renommée).
 * C105 demande au designer si une prop exposée doit être modifiable ou rester fixe ; une icône remplit `@icons`, les autres propriétés gardent le modèle `@fixed`.
 * C44, la validation des règles, vient du moteur
 * (`constatsDuMoteur.ts`). Le modèle que la correction posera est celui du
 * socle : il pose `@usage`, `@prop`, `@boolean` et `@icons`, jamais `@default`,
 * `@do`, `@dont` ni `@pairs`, qui demandent un jugement du designer.
 *
 * Les modèles des corrections sont retenus ici, par identifiant de correction :
 * l'écriture (`ecriture/regles.ts`) les relit au moment d'appliquer.
 */
import { CALQUES_DU_KIT_DE_REGLES, REGISTRES, estUneIconeCertaine, formeReconnue, nomCompacte, nomDIcone, termeReconnu } from '@ucm-kit/core/referentiel';
import { lectureComplete, TEXTES_DES_CONSTATS, type Constat, type Correction, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { sansSuffixeDePropriete } from '@ucm-kit/core/format';
import type { ContractProp } from '@ucm-kit/core/format';
import type { InventairesDeLaDemande } from 'ucm-plugin-socle/src/composant/analyse/inventaires';
import { normalizePropKey, normalizePropValue } from 'ucm-plugin-socle/src/composant/analyse/proprietesEtEtats';
import { candidatsPartages, extractRules, rulesContainerOwner, textOfLayer } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import { cleDeRegle, ruleTagFromLayerName } from 'ucm-plugin-socle/src/composant/contract/rulesModel';
import type { ResultatInterne } from 'ucm-plugin-socle/src/composant/analyse/resultat';
import { elideContract } from 'ucm-plugin-socle/src/composant/contract/elideNeutrals';
import { extractContractPropertyModel } from 'ucm-plugin-socle/src/composant/contract/parsers';
import { cibleCompacte, etatDuChoixIcone, identiteDeRegle, modeleDeRegles, nombreDeRegles, piecesAPoser, reglesManquantes, restreindreAuParent, surfaceDesReglesDuParent } from 'ucm-plugin-socle/src/composant/template/modele';
import type { ContratLu, ModeleDeRegles } from 'ucm-plugin-socle/src/composant/template/modele';
import { estUnePieceInterne } from 'ucm-plugin-socle/src/composant/contract/imbriques';
import { refusDeProprieteFixe } from 'ucm-plugin-socle/src/composant/contract/propertySurface';
import { REPONSE_FIXE, REPONSE_MODIFIABLE } from './textesSansPropriete';
import { resoudreLesSources, varianteDuCatalogue } from 'ucm-plugin-socle/src/composant/template/sources';

type EditionIcone = { tailles: boolean; icones: { nom: string; id: string; taille: string; icone: string; tailles: boolean }[]; fixes: { id: string; cible: string }[] };

/** Les calques masqués portent une réponse : le parcours garde leur visibilité. */
export function reglesIconesDuBloc(bloc: InstanceNode): InstanceNode[] {
  return reglesDuBloc(bloc, 'icons');
}

const reglesDuBloc = (bloc: InstanceNode, tag: string): InstanceNode[] =>
  bloc.findAll((n) => n.type === 'INSTANCE' && n.findOne((c) => {
    // Le calque de tag se reconnaît comme l'Exporter le lit (`ruleTagFromLayerName`) : casse et espaces autour libres.
    if (ruleTagFromLayerName(c.name) !== tag) return false;
    let parent = c.parent;
    while (parent && parent !== n && parent.type !== 'INSTANCE') parent = parent.parent;
    return parent === n;
  }) !== null) as InstanceNode[];

/**
 * Lit le bloc, puis la variante que l'écriture emploierait. Un échec garde le repli ancien kit. Un propriétaire sans prop exposée ne pose
 * ni C105 ni C106 : il ne lit rien. La page et ses sources se lisent une fois pour toutes les pièces qu'elle porte.
 */
export async function lireLesEditionsDesIcones(interne: ResultatInterne, inventaires?: InventairesDeLaDemande): Promise<ReadonlyMap<string, EditionIcone>> {
  const editions = new Map<string, EditionIcone>();
  const conteneurs = new Map<PageNode, InstanceNode[]>();
  const variantes = new Map<PageNode, Promise<ComponentNode | InstanceNode | undefined>>();
  for (const lu of [interne, ...interne.pourLaPublication?.pieces?.values() ?? []]) {
    const composant = lu.pourLaPublication?.componentSet;
    if (!composant || !(lu.pourLaPublication?.proprietesExposees?.length || lu.pourLaPublication?.fixeesDesIcones?.length)) continue;
    try {
      let page: BaseNode | null = composant;
      while (page && page.type !== 'PAGE') page = page.parent;
      const active = page as PageNode | null ?? figma.currentPage;
      if (!conteneurs.has(active)) conteneurs.set(active, candidatsPartages(active, inventaires).filter((n): n is InstanceNode => n.type === 'INSTANCE'));
      const bloc = conteneurs.get(active)!.find((n) => rulesContainerOwner(n) === nomCompacte(composant.name));
      const aLesTailles = (n: ComponentNode | InstanceNode): boolean => [CALQUES_DU_KIT_DE_REGLES.tailleModifiable, CALQUES_DU_KIT_DE_REGLES.tailleStricte].every((nom) => n.findOne((c) => c.name === nom) !== null);
      if (!variantes.has(active)) {
        variantes.set(active, resoudreLesSources(lu.rules.releve).then(({ sources }) =>
          (sources ? sources.regles.get('icons') ?? varianteDuCatalogue(sources.regles, 'icons') ?? undefined : undefined)).catch(() => undefined));
      }
      const variante = await variantes.get(active);
      const icones = (bloc ? reglesIconesDuBloc(bloc) : []).map((r) => ({ nom: nomDIcone(textOfLayer(r, CALQUES_DU_KIT_DE_REGLES.icone)), id: r.id, taille: etatDuChoixIcone(r, 'taille'), icone: etatDuChoixIcone(r, 'icone'), tailles: aLesTailles(r) }));
      const fixes = (bloc ? reglesDuBloc(bloc, 'fixed') : []).map((r) => ({ id: r.id, cible: cleDeRegle(textOfLayer(r, CALQUES_DU_KIT_DE_REGLES.cible)) }));
      editions.set(composant.id, { tailles: !!variante && aLesTailles(variante), icones, fixes });
    } catch { editions.set(composant.id, { tailles: false, icones: [], fixes: [] }); }
  }
  return editions;
}

/** L'hôte et les pièces locales déjà lus par le moteur et le relevé. La session garde ces faits sans `pourLaPublication`. */
export function constatsDesProprietesExposees(interne: ResultatInterne, releve: ReleveDeComposant, editions: ReadonlyMap<string, EditionIcone> = new Map()): Constat[] {
  const lues = [...interne.pourLaPublication?.pieces ?? []].flatMap(([id, piece]) => {
    const wrapper = releve.wrappers?.find((w) => w.id === id && w.distante === false);
    if (!wrapper || wrapper.variants.some((v) => !v.layers)) return [];
    return [{ interne: piece, releve: { ...releve,
      jeu: { id, cle: wrapper.cle, nom: wrapper.nom }, proprietes: wrapper.proprietes, wrappers: [],
      variants: wrapper.variants.map((v) => ({ ...v, layers: v.layers!, modesEffectifs: v.modesEffectifs ?? {} })),
    } }];
  });
  const pieces = new Map(lues.filter((piece) => estUnePieceInterne(piece.releve.jeu.nom)).map((piece) => [piece.releve.jeu.cle, piece] as const));
  return [{ interne, releve }, ...lues].flatMap((proprietaire) => constatsDuProprietaireExpose(proprietaire, pieces, editions.get(proprietaire.releve.jeu.id ?? '')));
}

interface ProprietaireLu { readonly interne: ResultatInterne; readonly releve: ReleveDeComposant }

/** Sans lecture complète ni bloc de règles unique, une réponse n'a pas de domicile : aucune question. */
const peutPoserSesQuestions = ({ interne, releve }: ProprietaireLu): boolean =>
  lectureComplete(releve) && interne.couverture.etat === 'complete' && interne.rules.sectionFound && (interne.rules.homonymes?.length ?? 0) === 0;

/**
 * Vrai quand la pièce interne exposée répond déjà pour la prop de son hôte. Une prop que la pièce remonte elle-même se demande sur la pièce,
 * dont la réponse vaut pour l'hôte. L'axe propre de la pièce est modifiable sans question tant que l'hôte ne pose pas toutes ses valeurs :
 * l'exposition est alors le seul accès aux autres. Un axe que l'hôte épuise peut venir de l'exposition d'une autre propriété, donc se demande.
 */
function laPieceRepond(piece: ProprietaireLu, prop: ContractProp, posees: readonly string[]): boolean {
  const deLaPiece = prop.source && piece.interne.props[prop.source.prop];
  if (!deLaPiece) return false;
  if (deLaPiece.source) return peutPoserSesQuestions(piece);
  return deLaPiece.type !== 'enum' || deLaPiece.values.some((valeur) => !posees.includes(valeur));
}

/** La condition du socle juge la prop ; les origines du moteur et les layers du relevé donnent seuls les faits de sa question. */
function constatsDuProprietaireExpose(proprietaire: ProprietaireLu, pieces: ReadonlyMap<string, ProprietaireLu>, edition?: EditionIcone): Constat[] {
  const { interne, releve } = proprietaire;
  if (!interne.pourLaPublication || !peutPoserSesQuestions(proprietaire)) return [];
  const publication = interne.pourLaPublication;
  const runtimeProps = new Set([...Object.values(publication.icons), ...Object.values(publication.iconesEn15.icons)].flatMap(({ runtimeProp }) => runtimeProp ? [runtimeProp] : []));
  const layers = new Map(releve.variants.flatMap((v) => v.layers.map((l) => [l.id, l] as const)));
  const constats: Constat[] = [];
  for (const origine of publication.fixeesDesIcones ?? []) {
    const reglesIcone = edition?.icones.filter((r) => r.nom === origine.calque) ?? [];
    const regle = reglesIcone[0];
    if (!(regle ? regle.tailles : edition?.tailles) || reglesIcone.length > 1) continue;
    const fixes = edition?.fixes.filter((r) => r.cible === origine.cle || r.cible === cleDeRegle(origine.cle)) ?? [];
    if (fixes.length !== 1) continue;
    const id = `C106:${releve.jeu.id}:${origine.cle}`;
    const nature = origine.taille ? 'taille' : 'icone';
    const constat: Constat = { id, code: 'C106', type: 'corriger', famille: 'regles', variants: [], layers: [],
      faits: { composant: releve.jeu.nom, proprietaireId: releve.jeu.id ?? publication.componentSet.id, nature, calque: origine.calque, propriete: origine.cle, editionIcone: 1, regleIcone: regle?.id ?? '', avantTaille: regle?.taille ?? '', avantIcone: regle?.icone ?? '' } };
    const correction = correctionDeProprieteFixe({ ...constat, code: 'C105', question: { id, candidats: [] } }, releve);
    if (!correction) continue;
    correction.cible.layers = [fixes[0].id]; correction.aRelire.reference = origine.cle;
    constat.correction = correction;
    constats.push(constat);
  }
  for (const [cle, prop] of Object.entries(interne.props)) {
    if (refusDeProprieteFixe(prop, cle, runtimeProps) !== null) continue;
    const origines = publication.proprietesExposees.filter((p) => p.cle === cle);
    const premiere = origines[0];
    const layer = premiere && layers.get(premiere.instanceId);
    if (!layer?.instanceDe || origines.length === 0) continue;
    const estUneIcone = estUneIconeCertaine({ nom: layer.nom, type: layer.type, instanceDe: layer.instanceDe });
    const nature = interne.taillesDIconesExposees.includes(cle) ? 'taille' : prop.type === 'instance-swap' && estUneIcone ? 'icone' : 'autre';
    const reglesIcone = edition?.icones.filter((r) => r.nom === nomDIcone(layer.nom)) ?? [];
    const regleIcone = reglesIcone[0];
    const moderne = regleIcone ? regleIcone.tailles : edition?.tailles === true;
    const valeurs = releve.variants.map((v) => {
      const origine = origines.find((o) => o.variantId === v.id);
      if (!origine) return undefined;
      return layers.get(origine.instanceDeValeurId ?? origine.instanceId)?.instanceDe?.valeurs?.[origine.figmaName]
        ?? publication.appliedByVariant.get(v.id)?.[cle];
    });
    const piece = pieces.get(layer.instanceDe.cle);
    if (piece && laPieceRepond(piece, prop, valeurs.flatMap((v) => typeof v === 'string' ? [normalizePropValue(v)] : []))) continue;
    const commune = valeurs.length > 0 && valeurs.every((v) => v !== undefined && v === valeurs[0]) ? String(valeurs[0]) : undefined;
    const strict = estUneIcone && interne.rules.iconRules.some((r) => r.iconName === nomDIcone(layer.nom) && r.policy === 'strict');
    const id = `C105:${releve.jeu.id}:${cle}`;
    const reponses = TEXTES_DES_CONSTATS.aFaireDuComposant.proprieteExposee[nature];
    constats.push({
      id, code: 'C105', type: 'corriger', famille: 'regles', gardable: true,
      variants: [...new Set(origines.map((o) => o.variantId))], layers: [...new Set(origines.map((o) => o.instanceId))],
      faits: { proprietaireId: releve.jeu.id ?? publication.componentSet.id, composant: releve.jeu.nom, calque: layer.nom,
        propriete: cle, proprieteFigma: sansSuffixeDePropriete(premiere.figmaName), composantDeLInstance: layer.instanceDe.nom, nature,
        ...(nature !== 'autre' && (nature === 'icone' || moderne) && reglesIcone.length <= 1 ? { editionIcone: 1, regleIcone: regleIcone?.id ?? '', avantTaille: regleIcone?.taille ?? '', avantIcone: regleIcone?.icone ?? '' } : {}),
        ...(nature === 'taille' && !moderne ? { ancienKit: 1 } : {}),
        ...(commune === undefined ? {} : { valeurCommune: commune }), ...(strict ? { strict: 1 } : {}) },
      question: { id, candidats: [{ cle: REPONSE_MODIFIABLE, nom: reponses.modifiable }, { cle: REPONSE_FIXE, nom: reponses.fixe }] },
    });
  }
  return constats;
}

/** La réponse fixe reprend l'ajout de règles retenu à l'analyse ; une lecture incomplète ne tire rien. */
export function correctionDeProprieteFixe(constat: Constat, releve: ReleveDeComposant | null, reponse: string = REPONSE_FIXE): Correction | null {
  if (constat.code !== 'C105' || !constat.question || !releve || !lectureComplete(releve) || typeof constat.faits.proprietaireId !== 'string' || typeof constat.faits.propriete !== 'string') return null;
  const proprietaire = constat.faits.proprietaireId;
  if (proprietaire !== releve.jeu.id && !releve.wrappers?.some((w) => w.id === proprietaire && w.distante === false)) return null;
  if (constat.faits.editionIcone === 1) {
    const nature = constat.faits.nature === 'taille' ? 'taille' : 'icone';
    return { id: constat.question.id, sorte: 'regles', cible: { layer: proprietaire, champ: nature },
      avant: String(constat.faits.regleIcone), apres: { nom: 'choix-icone', cle: String(constat.faits.calque), valeur: reponse === REPONSE_FIXE ? 'strict' : 'modifiable' },
      aRelire: { regle: 'icons', avant: String(nature === 'taille' ? constat.faits.avantTaille : constat.faits.avantIcone) } };
  }
  if (reponse !== REPONSE_FIXE) return null;
  return { ...correctionDAjout(proprietaire, constat.faits.propriete), id: constat.question.id,
    aRelire: { avant: null, regle: TEXTES_DES_CONSTATS.aFaireDuComposant.proprieteExposeeRegle } };
}

/** Ce qu'une correction de sorte `regles` demande (`apres.nom`). */
export type OperationDeRegles = 'creer' | 'creer-internes' | 'remplir' | 'ajouter' | 'retirer' | 'choix-icone';

/** Ce que l'analyse lit des règles d'un composant. */
export interface ReleveDesRegles {
  readonly composant: { readonly id: string; readonly nom: string };
  /** Une instance de règles écrit déjà le nom du composant. */
  readonly instancePresente: boolean;
  /** Ce que le template poserait pour ce composant. */
  readonly modele: ModeleDeRegles;
  /** Les propriétés que le contrat publie et que le template documenterait, telles que le contrat les nomme. */
  readonly proprietes: readonly string[];
  /**
   * Toutes les clés que le contrat publie pour ce composant, wrapper de
   * dimensions compris, quel qu'en soit le type : le modèle n'écrit pas de règle
   * pour un texte, mais une règle qui le vise vise une propriété réelle.
   */
  readonly publiees?: readonly string[];
  /** Les noms que les règles `@prop` et `@boolean` de l'instance visent, tels que le designer les a écrits. */
  readonly documentees: readonly string[];
  /** Les cibles des règles déjà posées, rédigées ou non, compactées par `cibleCompacte`. */
  readonly presentes: readonly string[];
  /** Les règles que le modèle pose et que l'instance ne porte pas. Vide sans instance. */
  readonly manquantes: ModeleDeRegles;
  /** La page qui porte le composant : le scan ne lit que celle-là. */
  readonly page?: string;
  /** Les autres composants de la page au même nom compacté : le conteneur ne se partage pas, le point du moteur le dit. */
  readonly homonymes?: readonly string[];
  /** Combien de conteneurs au nom vide ou marqué la page porte. */
  readonly orphelins?: number;
  /** Un seul conteneur au nom vide ou marqué sur la page : C43 propose d'y écrire le nom du composant plutôt que d'en poser un second. */
  readonly remplissable?: boolean;
  /** Combien de règles `@prop` ou `@boolean` rédigées ont une cible vide. */
  readonly reglesSansCible?: number;
  /** Les cibles `axe.valeur` des règles `@prop`, normalisées comme le contrat, rédigées ou non. */
  readonly valeursEcrites?: readonly string[];
  /** Les noms des règles `@boolean`, normalisés comme le contrat. */
  readonly booleennesEcrites?: readonly string[];
  /** Les noms de calque que les règles `@icons` de la page citent, tels que le designer les a écrits : C89 ne propose aucun nom à ces calques. */
  readonly iconesCitees?: readonly string[];
  /** Les politiques validées par le lecteur de règles, pour l'exposition C67. */
  readonly politiquesDesIcones?: readonly { iconName: string; policy: 'modifiable' | 'strict' }[];
}

/** Les propriétés que le modèle documente : une par axe, une par booléenne. */
export function proprietesDuModele(modele: ModeleDeRegles): string[] {
  const noms: string[] = [];
  for (const element of modele.sections.flatMap((section) => section.elements)) {
    if (element.genre !== 'regle' || (element.tag !== 'prop' && element.tag !== 'boolean') || !element.cible) continue;
    const nom = element.tag === 'prop' ? element.cible.slice(0, element.cible.lastIndexOf('.')) : element.cible;
    if (!noms.includes(nom)) noms.push(nom);
  }
  return noms;
}

export const identifiantDeCorrection = (composantId: string): string => `regles:creer:${composantId}`;
const identifiantDAjout = (composantId: string, propriete: string): string => `regles:ajouter:${composantId}:${propriete}`;

const axeDeLaCible = (cible: string): string => cible.slice(0, Math.max(0, cible.lastIndexOf('.')));

/** Les cibles `prop` et `boolean` que `manquantes` porte, groupées par propriété (axe ou clé), dans l'ordre du modèle. */
function ciblesManquantesParPropriete(manquantes: ModeleDeRegles): Map<string, { tag: 'prop' | 'boolean'; cibles: string[] }> {
  const groupes = new Map<string, { tag: 'prop' | 'boolean'; cibles: string[] }>();
  for (const section of manquantes.sections) {
    if (section.tag !== 'prop' && section.tag !== 'boolean') continue;
    for (const element of section.elements) {
      if (element.genre !== 'regle' || !element.cible) continue;
      const propriete = section.tag === 'prop' ? axeDeLaCible(element.cible) : element.cible;
      const groupe = groupes.get(propriete) ?? { tag: section.tag, cibles: [] };
      groupe.cibles.push(element.cible);
      groupes.set(propriete, groupe);
    }
  }
  return groupes;
}

function correctionDAjout(composantId: string, propriete: string): Correction {
  return {
    id: identifiantDAjout(composantId, propriete),
    sorte: 'regles',
    cible: { layer: composantId },
    avant: null,
    apres: { nom: 'ajouter' },
    aRelire: { regle: 'regles', avant: null },
  };
}

/** Le modèle réduit aux règles manquantes d'une propriété, sans séparateur. */
function modeleDUnAjout(manquantes: ModeleDeRegles, propriete: string): ModeleDeRegles {
  const sections = manquantes.sections.flatMap((section) => {
    const elements = section.elements.filter((element) => element.genre === 'regle' && element.cible !== undefined
      && (section.tag === 'boolean' ? element.cible === propriete : element.cible.startsWith(`${propriete}.`)));
    return elements.length > 0 && (section.tag === 'prop' || section.tag === 'boolean') ? [{ tag: section.tag, elements }] : [];
  });
  return { nom: manquantes.nom, sections };
}

/**
 * Vrai de deux noms compactés à une édition l'un de l'autre (lettre ajoutée, retirée ou remplacée, deux voisines échangées), le plus
 * long ayant au moins quatre lettres : en dessous, deux noms voisins se confondent trop souvent pour dire qu'un seul a changé.
 */
function nomsVoisins(a: string, b: string): boolean {
  const [court, long] = a.length <= b.length ? [a, b] : [b, a];
  if (long.length < 4 || long.length - court.length > 1 || a === b) return false;
  let debut = 0;
  while (debut < court.length && court[debut] === long[debut]) debut += 1;
  if (long.length === court.length) {
    if (court.slice(debut + 1) === long.slice(debut + 1)) return true;
    return court[debut] === long[debut + 1] && court[debut + 1] === long[debut] && court.slice(debut + 2) === long.slice(debut + 2);
  }
  return court.slice(debut) === long.slice(debut + 1);
}

/**
 * Vrai de deux noms que la comparaison compacte rapproche : le même nom écrit autrement, ou à une édition près (`nomsVoisins`). Une
 * règle écrite `iconleft` pour la propriété `iconLeft` en est le cas le plus courant, et c'est l'export qui la tient pour détachée.
 */
function nomsRapproches(a: string, b: string): boolean {
  return a === b || nomsVoisins(a, b);
}

/** Les axes `@prop` du modèle par nom compacté, avec la cible compactée de chacune de leurs valeurs. */
function axesDuModele(modele: ModeleDeRegles): Map<string, { nom: string; valeurs: Set<string> }> {
  const axes = new Map<string, { nom: string; valeurs: Set<string> }>();
  for (const section of modele.sections) {
    if (section.tag !== 'prop') continue;
    for (const element of section.elements) {
      if (element.genre !== 'regle' || !element.cible) continue;
      const nom = axeDeLaCible(element.cible);
      const axe = axes.get(nomCompacte(nom)) ?? { nom, valeurs: new Set<string>() };
      axe.valeurs.add(cibleCompacte(element.cible));
      axes.set(nomCompacte(nom), axe);
    }
  }
  return axes;
}

/** Une valeur d'axe en forme reconnue ; deux écritures tolérées d'un même terme d'un registre (`error`, `danger`) donnent la même forme. */
function formeDeValeur(valeur: string): string {
  for (const registre of REGISTRES) {
    const terme = termeReconnu(registre, valeur);
    if (terme) return terme.id;
  }
  return formeReconnue(valeur);
}

/** Les valeurs des cibles `axe.valeur`, par axe, en forme reconnue et triées : deux axes de mêmes valeurs ont la même signature. */
function signaturesParAxe(cibles: Iterable<string>): Map<string, string> {
  const formes = new Map<string, Set<string>>();
  for (const cible of cibles) {
    const axe = axeDeLaCible(cible);
    formes.set(axe, (formes.get(axe) ?? new Set<string>()).add(formeDeValeur(cible.slice(axe.length + 1))));
  }
  return new Map([...formes].map(([axe, valeurs]) => [axe, [...valeurs].sort().join('')]));
}

/**
 * Les noms des composants internes de l'hôte qui recevront un bloc de règles avec le sien : `piecesAPoser`, la définition que l'écriture
 * relit au moment d'écrire (`ecriture/regles.ts`). `undefined` quand le résultat ne porte pas de pièces (un double de test) ou que leur lecture
 * lève : la carte garde alors sa phrase générique.
 */
export function internesAPoser(interne: Pick<ResultatInterne, 'pourLaPublication'>): string[] | undefined {
  if (!interne.pourLaPublication?.pieces) return undefined;
  try {
    return piecesAPoser(interne as ResultatInterne).map((piece) => piece.composant.name);
  } catch {
    return undefined;
  }
}

/**
 * C43, C45 : les constats d'un relevé de règles. Sans relevé, aucun. `internes` donne les composants internes qui reçoivent un bloc avec
 * celui de l'hôte (`internesAPoser`, calculé sur le moteur : le relevé des règles ne porte pas les pièces) ; C43 en garde le nombre et les noms.
 */
export function constatsDeRegles(releve: ReleveDesRegles | null, internes?: readonly string[]): Constat[] {
  if (!releve) return [];
  const { composant } = releve;
  // Deux composants au même nom compacté ne partagent pas leur conteneur : le point du moteur (`nom-compacte-double`) le dit seul.
  if ((releve.homonymes?.length ?? 0) > 0) return [];
  const seulementInternes = releve.instancePresente && (internes?.length ?? 0) > 0;
  let creation: Constat[] = [];
  if (!releve.instancePresente || seulementInternes) {
    // Un conteneur au nom vide ou marqué que la correction ne peut pas remplir seule reste dit par le point du moteur : C43 n'accuse pas deux fois.
    if (!seulementInternes && (releve.orphelins ?? 0) > 0 && releve.remplissable !== true) return [];
    const correction: Correction = {
      id: identifiantDeCorrection(composant.id),
      sorte: 'regles',
      cible: { layer: composant.id },
      avant: null,
      apres: { nom: seulementInternes ? 'creer-internes' : releve.remplissable === true ? 'remplir' : 'creer' },
      aRelire: { regle: 'regles', avant: null },
    };
    creation = [{
      id: 'regles:C43', code: 'C43', type: 'corriger', famille: 'regles', variants: [], layers: [],
      faits: { composant: composant.nom, regles: nombreDeRegles(releve.modele), proprietes: releve.proprietes.join(', '), ...(seulementInternes ? { seulementInternes: 1 } : {}), ...(releve.page ? { page: releve.page } : {}), ...(internes ? { internes: internes.length, ...(internes.length > 0 ? { nomsInternes: internes.join(', ') } : {}) } : {}) },
      correction,
    }];
    if (!releve.instancePresente) return creation;
  }
  // L'export rattache une règle à sa propriété par égalité de `cleDeRegle` : Architect compare les mêmes clés, pas les noms compactés.
  const documentees = new Map(releve.documentees.map((nom) => [cleDeRegle(nom), nom]));
  const connues = new Set([...releve.proprietes, ...(releve.publiees ?? [])].map(cleDeRegle));
  const manquantes = ciblesManquantesParPropriete(releve.manquantes);
  const axes = axesDuModele(releve.modele);

  // Une propriété sans règle et une règle sans propriété au nom voisin, ou au même nom compacté mais à une autre clé : une seule règle probablement renommée, jamais plusieurs candidates (Q-F89-13).
  const sansRegle = releve.proprietes.filter((propriete) => !documentees.has(cleDeRegle(propriete)));
  const sansPropriete = [...documentees].filter(([cle]) => !connues.has(cle)).map(([, regle]) => regle);
  const renommees = new Map<string, string>();
  for (const propriete of sansRegle) {
    const candidates = sansPropriete.filter((regle) => nomsRapproches(nomCompacte(propriete), nomCompacte(regle)));
    if (candidates.length !== 1) continue;
    if (sansRegle.filter((autre) => nomsRapproches(nomCompacte(autre), nomCompacte(candidates[0]))).length !== 1) continue;
    renommees.set(propriete, candidates[0]);
  }
  // D13 : sans nom voisin, une règle et une propriété qui ont le même ensemble de valeurs (`severity.error` et `Type=Error`) sont une seule
  // règle renommée. Les deux constats d'avant ne disaient qu'une cause.
  const signaturesDuModele = signaturesParAxe(releve.modele.sections.flatMap((section) => (section.tag === 'prop'
    ? section.elements.flatMap((element) => (element.genre === 'regle' && element.cible ? [element.cible] : []))
    : [])));
  const signaturesEcrites = signaturesParAxe(releve.valeursEcrites ?? []);
  const renommeesParValeurs = new Map<string, string>();
  const dejaRenommees = new Set(renommees.values());
  const libres = sansPropriete.filter((regle) => !dejaRenommees.has(regle));
  const sansRegleLibres = sansRegle.filter((propriete) => !renommees.has(propriete));
  for (const propriete of sansRegleLibres) {
    const signature = signaturesDuModele.get(propriete);
    if (!signature) continue;
    const candidates = libres.filter((regle) => signaturesEcrites.get(regle) === signature);
    if (candidates.length !== 1) continue;
    if (sansRegleLibres.filter((autre) => signaturesDuModele.get(autre) === signature).length !== 1) continue;
    renommeesParValeurs.set(propriete, candidates[0]);
  }
  const renommeesParRegle = new Set([...renommees.values(), ...renommeesParValeurs.values()]);

  const constats: Constat[] = [...creation];
  for (const propriete of sansRegle) {
    const regleParValeurs = renommeesParValeurs.get(propriete);
    if (regleParValeurs !== undefined) {
      constats.push({
        id: `regles:C45:renommee:${propriete}`, code: 'C45', type: 'corriger', famille: 'regles', variants: [], layers: [],
        faits: { composant: composant.nom, propriete, regle: regleParValeurs, ecart: 'renommee' },
      });
      continue;
    }
    const regle = renommees.get(propriete);
    if (regle !== undefined) {
      constats.push({
        id: `regles:C45:regle-renommee:${propriete}`, code: 'C45', type: 'corriger', famille: 'regles', variants: [], layers: [],
        faits: { composant: composant.nom, propriete, regle, ecart: 'regle-renommee' },
      });
      continue;
    }
    const regles = manquantes.get(propriete)?.cibles.length ?? 0;
    // Sans règle à poser, la correction n'écrirait rien : le constat reste seul.
    constats.push({
      id: `regles:C45:sans-regle:${propriete}`, code: 'C45', type: 'corriger', famille: 'regles', variants: [], layers: [],
      faits: { composant: composant.nom, propriete, ecart: 'sans-regle', regles },
      ...(regles > 0 ? { correction: correctionDAjout(composant.id, propriete) } : {}),
    });
  }
  for (const [propriete, { tag, cibles }] of manquantes) {
    if (tag !== 'prop' || !documentees.has(cleDeRegle(propriete))) continue;
    constats.push({
      id: `regles:C45:sans-valeur:${propriete}`, code: 'C45', type: 'corriger', famille: 'regles', variants: [], layers: [],
      faits: { composant: composant.nom, propriete, valeurs: cibles.map((cible) => cible.slice(propriete.length + 1)).join(', '), ecart: 'sans-valeur', regles: cibles.length },
      correction: correctionDAjout(composant.id, propriete),
    });
  }
  // Une valeur écrite que l'axe n'a pas : aucune correction, le designer dit si la règle ou le composant se trompe (Q-F89-2).
  const inconnues = new Set<string>();
  for (const ecrite of releve.valeursEcrites ?? []) {
    const axe = axes.get(nomCompacte(axeDeLaCible(ecrite)));
    if (!axe || axe.valeurs.has(cibleCompacte(ecrite)) || inconnues.has(cibleCompacte(ecrite))) continue;
    inconnues.add(cibleCompacte(ecrite));
    constats.push({
      id: `regles:C45:valeur-inconnue:${ecrite}`, code: 'C45', type: 'corriger', famille: 'regles', variants: [], layers: [],
      faits: { composant: composant.nom, propriete: axe.nom, regle: ecrite, ecart: 'valeur-inconnue' },
    });
  }
  for (const [cle, regle] of documentees) {
    if (connues.has(cle) || renommeesParRegle.has(regle)) continue;
    constats.push({ id: `regles:C45:sans-propriete:${regle}`, code: 'C45', type: 'corriger', famille: 'regles', variants: [], layers: [], faits: { composant: composant.nom, regle, ecart: 'sans-propriete' } });
  }
  // `@boolean` posé sur un axe : l'axe existe, mais pas comme booléenne (N-73).
  for (const nom of releve.booleennesEcrites ?? []) {
    if (!axes.has(nomCompacte(nom))) continue;
    constats.push({ id: `regles:C45:sans-propriete:${nom}`, code: 'C45', type: 'corriger', famille: 'regles', variants: [], layers: [], faits: { composant: composant.nom, regle: nom, ecart: 'sans-propriete', surUnAxe: 1 } });
  }
  // Une règle dont la cible est vide ne vise rien (N-72) : un constat pour toutes, sans nom à citer.
  const vides = releve.reglesSansCible ?? 0;
  if (vides > 0) {
    constats.push({ id: 'regles:C45:sans-propriete:', code: 'C45', type: 'corriger', famille: 'regles', variants: [], layers: [], faits: { composant: composant.nom, regle: '', ecart: 'sans-propriete', regles: vides } });
  }
  return constats;
}

let modelesRetenus: ReadonlyMap<string, ModeleDeRegles> = new Map();

/** Retient le modèle de la correction de la dernière analyse, par identifiant de correction. */
export function retenirLesModeles(releve: ReleveDesRegles | null, questions: readonly Constat[] = []): void {
  const retenus = new Map<string, ModeleDeRegles>();
  if (releve && !releve.instancePresente) retenus.set(identifiantDeCorrection(releve.composant.id), releve.modele);
  if (releve?.instancePresente) {
    for (const constat of constatsDeRegles(releve)) {
      if (constat.correction?.apres.nom !== 'ajouter') continue;
      retenus.set(constat.correction.id, modeleDUnAjout(releve.manquantes, String(constat.faits.propriete)));
    }
  }
  for (const question of questions) {
    if (question.code !== 'C105' || question.faits.editionIcone === 1 || !question.question || typeof question.faits.propriete !== 'string') continue;
    retenus.set(question.question.id, { nom: String(question.faits.composant), sections: [{ tag: 'fixed', elements: [{ genre: 'regle', tag: 'fixed', cible: question.faits.propriete }] }] });
  }
  modelesRetenus = retenus;
}

export function modelesDeLAnalyse(): ReadonlyMap<string, ModeleDeRegles> {
  return modelesRetenus;
}

/**
 * Les clés que le composant déclare lui-même. Figma refuse
 * `componentPropertyDefinitions` sur un variant et renvoie à son jeu ; une
 * lecture qui lève ne restreint rien.
 */
function clesDeclarees(composant: ComponentNode | ComponentSetNode): ReadonlySet<string> | null {
  const porteur = composant.type === 'COMPONENT' && composant.parent?.type === 'COMPONENT_SET' ? composant.parent : composant;
  try {
    return new Set(Object.keys(extractContractPropertyModel(porteur.componentPropertyDefinitions, []).props));
  } catch {
    return null;
  }
}

/** La page qui porte un node, ou la page active. */
function pageDe(node: BaseNode): PageNode {
  let courant: BaseNode | null = node;
  while (courant && courant.type !== 'PAGE') courant = courant.parent;
  return (courant as PageNode | null) ?? figma.currentPage;
}

/** Ce que la lecture des règles prend du résultat interne du moteur. */
export type SurfaceDuMoteur = Pick<ResultatInterne, 'props' | 'stateModel' | 'imbriques'> & Partial<Pick<ResultatInterne, 'taillesDIconesExposees'>>;

/**
 * Les `props` et le `stateModel` tels que le contrat publié les écrit : le
 * contrat n'écrit ni `null`, ni `{}`, ni `[]` (`elideContract`), et le modèle
 * des règles se lit sur cette forme. Une copie : le résultat interne n'est pas modifié.
 */
export function contratDesReglesDe(surface: Pick<SurfaceDuMoteur, 'props' | 'stateModel'>): ContratLu {
  return elideContract({ props: surface.props, stateModel: surface.stateModel }, []) as ContratLu;
}

/** Les cibles rédigées ou non, compactées par `cibleCompacte`, avec un espace propre à `fixed` par `identiteDeRegle`. */
export function ciblesPresentes(
  lues: Pick<Awaited<ReturnType<typeof extractRules>>, 'propDescriptions' | 'booleanDescriptions' | 'ciblesNonRedigees'> & Partial<Pick<Awaited<ReturnType<typeof extractRules>>, 'fixedProps'>>,
): string[] {
  return [
    ...Object.entries(lues.propDescriptions).flatMap(([axe, valeurs]) => Object.keys(valeurs).map((valeur) => `${axe}.${valeur}`)),
    ...Object.keys(lues.booleanDescriptions),
    ...lues.ciblesNonRedigees,
  ].map(cibleCompacte).concat((lues.fixedProps ?? []).map((cible) => identiteDeRegle('fixed', cible)));
}

/**
 * Lit les règles du composant sur la page qui le porte, avec la surface que
 * l'analyse du moteur vient de produire. Les `props` sont restreintes à la surface
 * que la création rend au parent (`surfaceDesReglesDuParent`) : une prop exposée par
 * une instance, ou un composant imbriqué, n'ajoute pas de règle au bloc de l'hôte. Avec `inventaires`,
 * le scan de la page est celui que le moteur de la même demande a déjà lu.
 */
export async function lireLesRegles(
  composant: ComponentNode | ComponentSetNode,
  surfaceDuMoteur: SurfaceDuMoteur,
  inventaires?: InventairesDeLaDemande,
): Promise<ReleveDesRegles> {
  const page = pageDe(composant);
  const scanDesRegles = () => extractRules(composant, page, inventaires);
  const lues = await (inventaires ? inventaires.reglesDeLaPage(page, composant, scanDesRegles) : scanDesRegles());
  const contrat = contratDesReglesDe(surfaceDuMoteur);
  const declarees = clesDeclarees(composant);
  const surface = surfaceDesReglesDuParent(declarees, surfaceDuMoteur.imbriques.auParent, surfaceDuMoteur.taillesDIconesExposees);
  const ecartees = new Set(surfaceDuMoteur.taillesDIconesExposees ?? []);
  const modele = modeleDeRegles(composant.name, surface || ecartees.size > 0
    ? restreindreAuParent(contrat, surface ?? new Set(Object.keys(surfaceDuMoteur.props).filter((cle) => !ecartees.has(cle))))
    : contrat);
  const instancePresente = lues.releve.conteneurDuComposant;
  // Les cibles `axe.valeur` des règles `@prop`, normalisées comme le contrat. Une règle non rédigée garde la cible écrite : elle se normalise ici.
  const ecrites = [
    ...Object.entries(lues.propDescriptions).flatMap(([axe, valeurs]) => Object.keys(valeurs).map((valeur) => `${axe}.${valeur}`)),
    ...lues.ciblesNonRedigees.filter((cible) => cible.indexOf('.') > 0).map((cible) => {
      const point = cible.indexOf('.');
      return `${normalizePropKey(cible.slice(0, point))}.${normalizePropValue(cible.slice(point + 1))}`;
    }),
  ];
  // Un nom de propriété qui porte un point (`Size.Mode`) coupe la cible au mauvais endroit : la cible s'attache à celle du modèle qui
  // s'écrit pareil à ses points près, et c'est l'axe du modèle qui compte (N-74).
  const sansPoint = (cible: string): string => cibleCompacte(cible).replace(/\./g, '');
  const cibleDuModele = new Map<string, string>();
  for (const section of modele.sections) {
    if (section.tag !== 'prop') continue;
    for (const element of section.elements) if (element.genre === 'regle' && element.cible) cibleDuModele.set(sansPoint(element.cible), element.cible);
  }
  const rattachees = ecrites.map((ecrite) => cibleDuModele.get(sansPoint(ecrite)) ?? null);
  const booleennesNonRedigees = lues.ciblesNonRedigees.filter((cible) => cible.indexOf('.') <= 0);
  const presentes = [
    ...ecrites.map((ecrite, rang) => cibleCompacte(rattachees[rang] ?? ecrite)),
    ...Object.keys(lues.booleanDescriptions).map(cibleCompacte),
    ...booleennesNonRedigees.map(cibleCompacte),
  ];
  // L'axe du modèle remplace l'axe écrit quand le point du nom coupait la cible au mauvais endroit. Quand les deux ne diffèrent que par
  // l'écriture (`icon_position` pour `iconPosition`), l'export ne rattache pas la règle : l'axe écrit reste, et C45 la dit renommée.
  const axesDocumentes = ecrites.map((ecrite, rang) => {
    const ecrit = axeDeLaCible(ecrite);
    const duModele = axeDeLaCible(rattachees[rang] ?? ecrite);
    return nomCompacte(ecrit) === nomCompacte(duModele) ? ecrit : duModele;
  });
  const valeursEcrites = ecrites.filter((_, rang) => rattachees[rang] === null);
  const orphelins = lues.orphelins ?? 0;
  return {
    composant: { id: composant.id, nom: composant.name },
    instancePresente,
    modele,
    proprietes: proprietesDuModele(modele),
    publiees: Object.keys(surfaceDuMoteur.props),
    documentees: [...new Set([...axesDocumentes, ...Object.keys(lues.booleanDescriptions), ...booleennesNonRedigees])],
    presentes,
    manquantes: instancePresente ? reglesManquantes(modele, new Set(presentes)) : { nom: composant.name, sections: [] },
    ...(typeof page.name === 'string' ? { page: page.name } : {}),
    homonymes: lues.homonymes ?? [],
    orphelins,
    remplissable: !instancePresente && orphelins === 1,
    reglesSansCible: lues.reglesSansCible ?? 0,
    valeursEcrites,
    booleennesEcrites: Object.keys(lues.booleanDescriptions),
    iconesCitees: (lues.iconRules ?? []).map(({ iconName }) => iconName),
    politiquesDesIcones: lues.iconRules ?? [],
  };
}
