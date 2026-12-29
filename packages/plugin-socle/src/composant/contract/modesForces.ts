/**
 * Les modes de variables forcés par une occurrence (forme 15.0, §2.11 et §2.14).
 *
 * Un calque de l'occurrence force un mode (`explicitVariableModes`) pour une collection. Le contrat ne porte aucun champ de mode par
 * calque : la perte se publie seulement quand une variable liée sous ce calque traverse la collection forcée, directement ou par alias.
 * La convention d'UCM étend la valeur imposée à toutes les variantes que l'occurrence atteint par l'axe d'états
 * de la pièce ou par un axe que son propriétaire expose (§2.12, étape 6) : une variable liée dans l'une d'elles suffit. Un mode forcé
 * qu'aucune résolution de variable liée ne traverse ne change rien et ne reçoit aucune perte.
 *
 * La perte se range dans `pertesDeValeur` du renvoi ; `pertesDesPieces.ts` la publie au chemin du renvoi.
 *
 * Un calque d'une variante de l'hôte ou d'une pièce, hors occurrence, suit la même règle (lot 5.11b). Les variantes de l'hôte sont
 * toutes publiées, et une pièce publie les siennes, que l'hôte les pose ou non.
 * La perte se range alors dans `warnings` et `projectionWarnings` de l'analyse : l'interface la montre, et le contrat la publie.
 */
import { peintureVisible } from '@ucm-kit/core/controles';
import type { ResultatInterne } from '../analyse/resultat';
import { avecArretAuxPieces, getAllNodes, isStaticallyHidden, sansLArretDe } from './exportableNodes';
import { variantesAtteintes } from './jugementDesCouleurs';
import { localisationsDe, partiesDe, phraseDe, pointDe, pousserLocalise, sujetSansNode } from './localisation';
import type { PointACorriger } from './localisation';
import type { PeintureLue } from '../analyse/faits';
import { opacitesDesVariables, sansLOpaciteDeLaVariable } from './opacitesDesVariables';
import { enfantsDe, champDuNoeud, respirerSiBesoin, ressourcesDesVariables } from './porteeDAnalyse';
import { lireUneFoisParIdentifiant, type LectureNative } from '../analyse/ressources';
import { calqueDeLaVariante, type PerteDeValeur, type RenvoiDePiece } from './renvoisDesPieces';

type Analyse = ResultatInterne;
type Modes = Readonly<Record<string, string>>;
type CollectionsDeVariable = (id: string, modes: Modes) => Promise<ReadonlySet<string>>;

/** Les alias d'une liaison ou d'une valeur, couleur composée comprise. */
function variablesLieesDans(valeur: unknown): string[] {
  const ids: string[] = [];
  const lire = (valeur: unknown): void => {
    if (!valeur || typeof valeur !== 'object') return;
    const alias = valeur as { type?: unknown; id?: unknown };
    if (alias.type === 'VARIABLE_ALIAS' && typeof alias.id === 'string') { ids.push(alias.id); return; }
    for (const suite of Array.isArray(valeur) ? valeur : Object.values(valeur)) lire(suite);
  };
  lire(valeur);
  return ids;
}

/**
 * Les identifiants de variable que ce calque lie : ses liaisons, celles de ses peintures et de ses effets visibles. Une peinture ou un effet
 * masqué ne rend rien, ni une peinture que le designer a mise à 0 %. Figma répète leurs liaisons dans celles du calque, sans dire laquelle
 * est masquée : cette copie se lit seulement quand la liste elle-même ne se lit pas (texte aux couleurs mélangées) ou, comme dans
 * `lirePeintures`, quand elle porte plus de liaisons que les peintures.
 */
async function variablesLiees(noeud: SceneNode): Promise<string[]> {
  const ids: string[] = [];
  const lire = (valeur: unknown) => ids.push(...variablesLieesDans(valeur));
  const champ = (nom: string): unknown => { try { return champDuNoeud(noeud, nom); } catch { return undefined; } };
  const liaisons = champ('boundVariables');
  const duCalque: Record<string, unknown> = liaisons && typeof liaisons === 'object' ? { ...liaisons } : {};
  for (const nom of ['fills', 'strokes', 'effects']) {
    const elements = champ(nom);
    if (!Array.isArray(elements)) continue;
    const lus = (elements as readonly unknown[]).filter((element): element is PeintureLue => element !== null && typeof element === 'object');
    if (nom !== 'effects' && variablesLieesDans(lus.map((element) => element.boundVariables)).length < variablesLieesDans(duCalque[nom]).length) continue;
    delete duCalque[nom];
    if (nom === 'fills') delete duCalque.textRangeFills;
    const opacites = nom === 'effects' ? null : await opacitesDesVariables(noeud, lus);
    for (const element of lus) {
      if (opacites ? peintureVisible(sansLOpaciteDeLaVariable(element, opacites)) : element.visible !== false) lire(element.boundVariables);
    }
  }
  lire(duCalque);
  return ids;
}

/** Les modes que ce calque force, par collection. */
function modesDe(noeud: SceneNode): Record<string, string> {
  try {
    const modes = champDuNoeud<Record<string, string> | undefined>(noeud, 'explicitVariableModes');
    return modes && typeof modes === 'object' ? modes : {};
  } catch { return {}; }
}

const modesForcesDe = (noeud: SceneNode): string[] => Object.keys(modesDe(noeud));

/**
 * Les collections de la résolution dans les modes effectifs. Dans une portée, les lectures passent par la mémoire de la demande,
 * que le relevé partage ; hors portée, par une mémoire propre au lecteur. Les cycles s'arrêtent à la variable déjà visitée.
 */
function lecteurDeCollections(): CollectionsDeVariable {
  const memoire = ressourcesDesVariables();
  const variablesPropres = new Map<string, Promise<LectureNative<Variable>>>();
  const collectionsPropres = new Map<string, Promise<LectureNative<VariableCollection>>>();
  const lireLaVariable = (id: string) => memoire
    ? memoire.variableNative(id) as Promise<LectureNative<Variable>>
    : lireUneFoisParIdentifiant(variablesPropres, id, () => figma.variables.getVariableByIdAsync(id));
  const lireLaCollection = (id: string) => memoire
    ? memoire.collectionNative(id) as Promise<LectureNative<VariableCollection>>
    : lireUneFoisParIdentifiant(collectionsPropres, id, () => figma.variables.getVariableCollectionByIdAsync(id));
  return async (id, modes) => {
    const trouvees = new Set<string>();
    const visitees = new Set<string>();
    const pile = [id];
    while (pile.length > 0) {
      await respirerSiBesoin();
      const courante = pile.pop()!;
      if (visitees.has(courante)) continue;
      visitees.add(courante);
      const lue = await lireLaVariable(courante);
      if (lue.etat !== 'lu') continue;
      const variable = lue.natif;
      const collectionId = variable.variableCollectionId;
      trouvees.add(collectionId);
      // Le mode par défaut se lit seulement pour une variable qui a un alias : une variable sans alias n'a rien à suivre.
      if (variablesLieesDans(variable.valuesByMode).length === 0) continue;
      let mode = modes[collectionId];
      if (!mode) {
        const collection = await lireLaCollection(collectionId);
        if (collection.etat === 'lu') mode = collection.natif.defaultModeId;
      }
      if (mode) pile.push(...variablesLieesDans(variable.valuesByMode[mode]));
    }
    return trouvees;
  };
}

/** Les collections traversées par les variables liées sous ce calque, calque compris, à toute profondeur. */
async function collectionsLieesSous(
  racine: SceneNode,
  collectionDe: CollectionsDeVariable,
  imposes: Modes,
): Promise<Set<string>> {
  const collections = new Set<string>();
  const pile: SceneNode[] = [racine];
  while (pile.length > 0) {
    await respirerSiBesoin();
    const noeud = pile.pop() as SceneNode;
    for (const id of await variablesLiees(noeud)) {
      const modes = { ...champDuNoeud<Modes | undefined>(noeud, 'resolvedVariableModes'), ...imposes };
      for (const collection of await collectionDe(id, modes)) collections.add(collection);
    }
    // Un sous-arbre toujours masqué n'entre pas dans le contrat : le mode n'y change aucun rendu.
    pile.push(...enfantsDe(noeud).filter((enfant) => !isStaticallyHidden(enfant)));
  }
  return collections;
}

/** Les noms de calque de l'instance à ce calque : le chemin qui le retrouve dans une autre variante. */
function cheminDeNoms(instance: SceneNode, noeud: SceneNode): string[] | null {
  const noms: string[] = [];
  let courant: BaseNode | null = noeud;
  while (courant && courant.id !== instance.id) {
    noms.unshift(courant.name);
    try { courant = champDuNoeud<BaseNode | null>(courant, 'parent'); } catch { return null; }
  }
  return courant ? noms : null;
}

/** Les calques de ce chemin de noms sous une variante. Un nom répété en rend plusieurs : rien ne dit lequel reçoit le mode. */
const parNoms = (racine: SceneNode, noms: readonly string[]): readonly SceneNode[] =>
  noms.reduce<readonly SceneNode[]>((cibles, nom) => cibles.flatMap((cible) => enfantsDe(cible).filter((enfant) => enfant.name === nom)), [racine]);

/** Vrai quand la résolution d'une variable liée sous ce calque ou sous son équivalent d'une variante atteinte traverse la collection forcée. */
async function modeEfficace(
  noeud: SceneNode,
  base: SceneNode,
  candidats: readonly SceneNode[],
  collectionDe: CollectionsDeVariable,
  forcees: readonly string[] = modesForcesDe(noeud),
): Promise<boolean> {
  const imposes = modesDe(noeud);
  const lieesIci = await collectionsLieesSous(noeud, collectionDe, imposes);
  if (forcees.some((collection) => lieesIci.has(collection))) return true;
  const chemin = cheminDeNoms(base, noeud);
  if (!chemin) return false;
  for (const candidat of candidats) {
    for (const equivalent of parNoms(candidat, chemin)) {
      const lieesLa = await collectionsLieesSous(equivalent, collectionDe, imposes);
      if (forcees.some((collection) => lieesLa.has(collection))) return true;
    }
  }
  return false;
}

/**
 * Les pertes de mode des calques propres d'une analyse : ceux de chaque variante (la pièce publie toutes les siennes, posées ou non),
 * hors des instances de pièce, dont l'occurrence porte la perte. Elles rejoignent `warnings` et `projectionWarnings`, avec leur point et leurs calques.
 */
async function poserLesModesDesVariantes(
  analyse: Analyse,
  collectionDe: CollectionsDeVariable,
): Promise<void> {
  const { matrix, composed } = analyse.pourLaPublication;
  const montrees = matrix.variants;
  if (montrees.length === 0) return;
  const arret = avecArretAuxPieces(composed);
  const canal: string[] = [];
  for (const { component } of montrees) {
    const base = component as unknown as SceneNode;
    for (const noeud of getAllNodes(base, [], arret)) {
      await respirerSiBesoin();
      if (modesForcesDe(noeud).length === 0 || composed.piecesInternes?.has(noeud.id)) continue;
      // Le mode d'un calque de variante ne vaut que pour cette variante : seule une variable liée sous lui le rend efficace.
      // L'extension aux variantes atteintes reste propre à l'occurrence (§2.12, étape 6).
      if (!await modeEfficace(noeud, base, [], collectionDe)) continue;
      pousserLocalise(canal, 'Layer', noeud, {
        famille: 'variables',
        propriete: 'explicitVariableModes',
        manque: 'il force un mode de variables qui change le rendu de son contenu.',
        impact: 'Le contrat ne dit pas ce mode : le développeur rendra ce contenu dans le mode de son contexte.',
        action: 'Retirez le mode de variables imposé si le contexte peut le donner, ou signalez cette limite au mainteneur du plugin, puis réexportez.',
      });
    }
  }
  const messages = [...new Set(canal)];
  if (messages.length === 0) return;
  const parties = analyse.parties as Map<string, PointACorriger>;
  const localisations = analyse.localisations as Map<string, readonly string[]>;
  const deLaPerte = localisationsDe(canal);
  for (const [message, point] of partiesDe(canal)) if (!parties.has(message)) parties.set(message, point);
  for (const message of messages) {
    localisations.set(message, [...new Set([...(localisations.get(message) ?? []), ...(deLaPerte.get(message) ?? [])])]);
    if (!analyse.warnings.includes(message)) analyse.warnings.push(message);
    (analyse.projectionWarnings as Set<string>).add(message);
  }
}

/** Les perte de mode d'une occurrence : un calque qui force un mode de la collection qu'une variable liée sous lui ou sous son équivalent atteint utilise. */
async function pertesDeModeDe(
  renvoi: RenvoiDePiece,
  proprietaire: Analyse,
  cible: Analyse,
  composed: ReturnType<typeof avecArretAuxPieces>,
  collectionDe: CollectionsDeVariable,
): Promise<PerteDeValeur[]> {
  const arret = sansLArretDe(composed, renvoi.instance.id);
  const forcants = getAllNodes(renvoi.instance, [], arret).filter((noeud) => modesForcesDe(noeud).length > 0);
  if (forcants.length === 0) return [];
  const atteintes = variantesAtteintes({ renvoi, proprietaire, cible });
  const candidats = cible.pourLaPublication.matrix.variants
    .filter(({ component }) => atteintes.has(component.id))
    .map(({ component }) => component as unknown as SceneNode);
  const pertes: PerteDeValeur[] = [];
  const citee = cible.pourLaPublication.matrix.variants.find(({ component }) => component.id === renvoi.variant)?.component;
  for (const noeud of forcants) {
    await respirerSiBesoin();
    // Le mode que la variante citée force déjà au même calque, à la même valeur, n'est pas un changement de l'occurrence.
    const equivalent = citee && await calqueDeLaVariante(renvoi.instance, citee, noeud);
    const deLaVariante = equivalent ? modesDe(equivalent) : {};
    const poses = Object.entries(modesDe(noeud)).filter(([collection, mode]) => deLaVariante[collection] !== mode).map(([collection]) => collection);
    if (poses.length === 0 || !await modeEfficace(noeud, renvoi.instance, candidats, collectionDe, poses)) continue;
    const point = pointDe(sujetSansNode('Layer', noeud.name, 'nom-publie'), {
      famille: 'variables',
      manque: 'il force un mode de variables qui change le rendu de son contenu.',
      impact: 'Le contrat ne dit pas ce mode : le développeur rendra ce contenu dans le mode de son contexte.',
      action: 'Retirez le mode de variables imposé si le contexte peut le donner, ou signalez cette limite au mainteneur du plugin, puis réexportez.',
    });
    pertes.push({ propriete: 'explicitVariableModes', nodeId: noeud.id, calque: noeud.name, message: phraseDe(point) });
  }
  return pertes;
}

/**
 * Pose, dans chaque renvoi de l'hôte et des pièces, les pertes de modes forcés. À appeler quand toutes les analyses existent : la
 * variante atteinte se lit sur l'analyse de la pièce citée.
 */
export async function poserLesModesForces(hote: Analyse, pieces: ReadonlyMap<string, Analyse>): Promise<void> {
  const analyses = [hote, ...pieces.values()];
  const analyseDeLaVariante = new Map<string, Analyse>();
  for (const analyse of analyses) {
    for (const { component } of analyse.pourLaPublication.matrix.variants) analyseDeLaVariante.set(component.id, analyse);
  }
  const collectionDe = lecteurDeCollections();
  const descendre = async (renvois: readonly RenvoiDePiece[], proprietaire: Analyse, composed: ReturnType<typeof avecArretAuxPieces>) => {
    for (const renvoi of renvois) {
      await respirerSiBesoin();
      const cible = analyseDeLaVariante.get(renvoi.variant);
      if (cible && cible !== hote) renvoi.pertesDeValeur.push(...await pertesDeModeDe(renvoi, proprietaire, cible, composed, collectionDe));
      await descendre(renvoi.pieces, cible ?? proprietaire, composed);
    }
  };
  for (const analyse of analyses) {
    const composed = avecArretAuxPieces(analyse.pourLaPublication.composed);
    for (const renvois of analyse.pourLaPublication.renvoisDesPieces.values()) await descendre(renvois, analyse, composed);
  }
  for (const analyse of analyses) await poserLesModesDesVariantes(analyse, collectionDe);
}
