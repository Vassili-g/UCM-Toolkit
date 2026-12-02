/**
 * Écrit les corrections de sorte `regles` : poser l'instance de règles d'un
 * composant qui n'en a pas, par `creerLesRegles` du socle (`creer`), remplir le
 * conteneur au nom vide ou marqué que la page porte (`remplir`, même appel, sur
 * la source `aRemplir`), ou lui poser les règles qu'elle ne porte pas, par
 * `ajouterLesRegles` (`ajouter`).
 *
 * `creer` et `remplir` posent aussi, dans le même geste, le bloc de chaque composant
 * interne de l'hôte qui laisse un choix et n'a pas encore le sien, sur la page de
 * son maître (`PortDEcritureDesRegles.pieces`, lu au moment d'écrire : l'analyse
 * retenue ne garde pas ce que ce calcul lit). Un composant interne dont le bloc est
 * apparu depuis, ou dont l'analyse ne se rend plus, n'est pas posé ; l'hôte l'est.
 * `creer-internes` demande un hôte déjà documenté et pose seulement les blocs internes.
 *
 * Chaque correction relit le document avant d'écrire : `creer` demande un
 * composant sans instance de règles, `remplir` en plus un conteneur vierge, `ajouter` une instance qui existe et une
 * règle encore absente, sinon la correction est sautée (`objet-change`). Les
 * corrections `ajouter` d'un même composant s'écrivent d'un seul appel, sur la
 * fusion de leurs modèles : deux clics sur Appliquer ne posent jamais une règle
 * deux fois. `retirer` reste refusé (`instance-remplie`), faute de sonde sur ce
 * que Figma garde d'une instance éditée. Une erreur de Figma saute la
 * correction. Une création entièrement nettoyée saute `erreur` sans périmer
 * l'analyse. Un conteneur créé resté en place, ou une erreur non structurée
 * après le début de la création, saute `conteneur-reste` et périme l'analyse.
 * Une instance collée touchée périme aussi l'analyse.
 *
 * Aucun `commitUndo` ici : le lot appelant pose le point d'annulation.
 */
import type { Correction } from '@ucm-kit/core/controles';
import { CALQUES_DU_KIT_DE_REGLES, nomCompacte } from '@ucm-kit/core/referentiel';
import { extractRules, orphelinsDeLaPage, porteLeNom, rulesContainerOwner } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import type { ReleveDeSource } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import type { Annonce } from 'ucm-plugin-socle/src/composant/annonce';
import { analyserLeComposant } from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import { ajouterLesRegles, CreationInterrompue, creerLesRegles, creerLesReglesEnUnGeste, nommerLeConteneur } from 'ucm-plugin-socle/src/composant/template/ecriture';
import type { CibleDeCreation } from 'ucm-plugin-socle/src/composant/template/ecriture';
import { nombreDeRegles, piecesAPoser, reglesManquantes } from 'ucm-plugin-socle/src/composant/template/modele';
import type { ModeleDeRegles, PieceAPoser, SectionDeModele } from 'ucm-plugin-socle/src/composant/template/modele';
import { chercherLaSourceDansLeDocument, resoudreLesSources, sourcesDeLaPiece } from 'ucm-plugin-socle/src/composant/template/sources';
import type { ResolutionDeSources } from 'ucm-plugin-socle/src/composant/template/sources';

import { ciblesPresentes, modelesDeLAnalyse } from '../regles';
import type { OperationDeRegles } from '../regles';

export type MotifDeReglesSaute = 'objet-change' | 'instance-remplie' | 'erreur' | 'conteneur-reste';

export interface ReglesSautees { readonly id: string; readonly motif: MotifDeReglesSaute; readonly instancesRestantes?: number }

export interface ResultatDEcritureDesRegles {
  /** Les identifiants des corrections écrites. */
  readonly ecrites: string[];
  readonly sautees: ReglesSautees[];
  /**
   * Présent quand une écriture interrompue laisse un conteneur créé, touche une instance collée ou ne garantit pas son nettoyage.
   */
  readonly peutAvoirEcrit?: true;
}

type Composant = ComponentNode | ComponentSetNode;

/** Ce que l'écriture demande à Figma : les doubles des tests le remplacent. */
export interface PortDEcritureDesRegles {
  composant(id: string): Promise<Composant | null>;
  /** Le relevé de la page du composant, complété de la source du document. */
  releve(composant: Composant): Promise<ReleveDeSource>;
  resoudre(releve: ReleveDeSource): Promise<ResolutionDeSources>;
  /** Les cibles que l'instance de règles du composant porte déjà, compactées par `cibleCompacte`. */
  presentes(composant: Composant): Promise<ReadonlySet<string>>;
  /** L'instance de règles qui écrit le nom du composant, `null` s'il n'y en a pas. */
  conteneur(composant: Composant): Promise<InstanceNode | null>;
  creer: typeof creerLesRegles;
  ajouter: typeof ajouterLesRegles;
  /**
   * Les composants internes de l'hôte qui reçoivent un bloc, relus sur le document au moment d'écrire. Absent d'un double de
   * test : l'hôte seul se pose.
   */
  pieces?(composant: Composant): Promise<readonly PieceAPoser[]>;
  /** Le geste qui pose les blocs des cibles, avec ou sans l'hôte. Absent d'un double : l'hôte seul peut se poser. */
  creerEnUnGeste?: typeof creerLesReglesEnUnGeste;
  /**
   * Écrit le nom du composant dans l'unique conteneur au nom vide ou marqué de sa page, sans toucher à ses règles ; `false` quand la
   * page n'en porte plus un seul. Absent d'un double de test : aucun conteneur à nommer.
   */
  nommerLOrphelin?(composant: Composant): Promise<boolean>;
}

function pageDe(node: BaseNode): PageNode {
  let courant: BaseNode | null = node;
  while (courant && courant.type !== 'PAGE') courant = courant.parent;
  return (courant as PageNode | null) ?? figma.currentPage;
}

const PORT_DE_FIGMA: PortDEcritureDesRegles = {
  async composant(id) {
    const node = await figma.getNodeByIdAsync(id).catch(() => null);
    if (!node || node.removed) return null;
    return node.type === 'COMPONENT' || node.type === 'COMPONENT_SET' ? node : null;
  },
  async releve(composant) {
    const { releve } = await extractRules(composant, pageDe(composant));
    if (releve.maitreLocal || releve.instanceSource) return releve;
    const distante = await chercherLaSourceDansLeDocument(async () => {}).catch(() => null);
    return distante ? { ...releve, maitreLocal: distante.maitreLocal, instanceSource: distante.instanceSource } : releve;
  },
  async presentes(composant) {
    return new Set(ciblesPresentes(await extractRules(composant, pageDe(composant))));
  },
  // Le critère est celui d'`extractRules` : le calque de nom, dans l'ordre des
  // instances de la page, donc la première instance qu'il lit.
  async conteneur(composant) {
    const page = pageDe(composant);
    const proprietaire = nomCompacte(composant.name);
    const porteurs = new Set<string>();
    for (const texte of page.findAllWithCriteria({ types: ['TEXT'] })) {
      if (!porteLeNom(texte, CALQUES_DU_KIT_DE_REGLES.nomDuComposant)) continue;
      for (let parent = texte.parent; parent && parent !== page; parent = parent.parent) {
        if (parent.type === 'INSTANCE') porteurs.add(parent.id);
      }
    }
    const instances = page.findAllWithCriteria({ types: ['INSTANCE'] }) as InstanceNode[];
    return instances.find((instance) => porteurs.has(instance.id) && rulesContainerOwner(instance) === proprietaire) ?? null;
  },
  resoudre: resoudreLesSources,
  creer: creerLesRegles,
  ajouter: ajouterLesRegles,
  async pieces(composant) {
    const analyse = await analyserLeComposant(async () => {}, { composant, page: pageDe(composant), publier: false });
    return analyse.etat === 'calculee' ? piecesAPoser(analyse.interne) : [];
  },
  creerEnUnGeste: creerLesReglesEnUnGeste,
  async nommerLOrphelin(composant) {
    const orphelins = orphelinsDeLaPage(pageDe(composant));
    if (orphelins.length !== 1) return false;
    await nommerLeConteneur(orphelins[0], composant.name);
    return true;
  },
};

/** Les modèles réunis en une section `prop` puis une section `boolean`, séparateurs laissés à `reglesManquantes`. */
function fusionner(modeles: readonly ModeleDeRegles[]): ModeleDeRegles {
  const sections: SectionDeModele[] = [];
  for (const tag of ['prop', 'boolean'] as const) {
    const elements = modeles.flatMap((modele) => modele.sections.filter((section) => section.tag === tag).flatMap((section) => section.elements));
    if (elements.length > 0) sections.push({ tag, elements });
  }
  return { nom: modeles[0]?.nom ?? '', sections };
}

/**
 * Applique les corrections de sorte `regles`, une à la fois ; les `ajouter`
 * d'un même composant s'écrivent ensemble, après les autres. Les autres sortes
 * sont ignorées. `modeles` donne, par identifiant de correction, le modèle que
 * l'analyse a retenu.
 */
export async function ecrireLesRegles(
  corrections: readonly Correction[],
  annoncer: Annonce = () => {},
  modeles: ReadonlyMap<string, ModeleDeRegles> = modelesDeLAnalyse(),
  port: PortDEcritureDesRegles = PORT_DE_FIGMA,
): Promise<ResultatDEcritureDesRegles> {
  const ecrites: string[] = [];
  const sautees: ReglesSautees[] = [];
  const ajouts = new Map<string, Correction[]>();
  let peutAvoirEcrit = false;
  for (const correction of corrections) {
    if (correction.sorte !== 'regles') continue;
    const saute = (motif: MotifDeReglesSaute): void => { sautees.push({ id: correction.id, motif }); };
    let ecritureLancee = false;
    const operation = correction.apres.nom as OperationDeRegles;
    if (operation === 'ajouter') {
      const layer = correction.cible.layer ?? '';
      ajouts.set(layer, [...(ajouts.get(layer) ?? []), correction]);
      continue;
    }
    try {
      const composant = correction.cible.layer ? await port.composant(correction.cible.layer) : null;
      if (!composant) { saute('objet-change'); continue; }
      const releve = await port.releve(composant);
      const seulementInternes = operation === 'creer-internes';
      if (operation !== 'creer' && operation !== 'remplir' && !seulementInternes) {
        saute(releve.conteneurDuComposant ? 'instance-remplie' : 'objet-change');
        continue;
      }
      if (releve.conteneurDuComposant !== seulementInternes) { saute('objet-change'); continue; }
      // `remplir` écrit le nom dans le conteneur que l'analyse a vu au nom vide ou marqué, sans toucher à ses règles ; un conteneur que
      // rien d'autre n'occupe reçoit en plus le modèle, comme `creer`. Si la page n'en porte plus un seul, rien ne s'écrit.
      if (operation === 'remplir' && !releve.conteneurVierge) {
        if (await port.nommerLOrphelin?.(composant)) ecrites.push(correction.id); else saute('objet-change');
        continue;
      }
      const modele = modeles.get(correction.id);
      if (!modele && !seulementInternes) { saute('objet-change'); continue; }
      const { sources } = await port.resoudre(releve);
      if (!sources) { saute('erreur'); continue; }
      const cibles: CibleDeCreation[] = [];
      if (!seulementInternes && modele) cibles.push({ composant, modele, sources });
      for (const piece of (await port.pieces?.(composant)) ?? []) {
        const sourcesDeLaCible = sourcesDeLaPiece(sources, piece.releve);
        if (sourcesDeLaCible) cibles.push({ composant: piece.composant, modele: piece.modele, sources: sourcesDeLaCible });
      }
      if (cibles.length === 0 || (seulementInternes && !port.creerEnUnGeste)) { saute('objet-change'); continue; }
      ecritureLancee = true;
      if ((seulementInternes || cibles.length > 1) && port.creerEnUnGeste) await port.creerEnUnGeste(cibles, annoncer);
      else await port.creer(cibles[0].composant, cibles[0].modele, cibles[0].sources, annoncer);
      ecrites.push(correction.id);
    } catch (erreur) {
      const interruption = erreur instanceof CreationInterrompue ? erreur : null;
      if (ecritureLancee && (!interruption || interruption.instancesRestantes > 0)) {
        sautees.push({ id: correction.id, motif: 'conteneur-reste', ...(interruption ? { instancesRestantes: interruption.instancesRestantes } : {}) });
        peutAvoirEcrit = true;
      } else {
        saute('erreur');
        if (ecritureLancee && interruption && interruption.instancesColleesTouchees > 0) peutAvoirEcrit = true;
      }
    }
  }
  for (const [layer, groupe] of ajouts) {
    if (await ajouterAuComposant(layer, groupe, modeles, port, annoncer, ecrites, sautees)) peutAvoirEcrit = true;
  }
  return { ecrites, sautees, ...(peutAvoirEcrit ? { peutAvoirEcrit } : {}) };
}

/** Un composant, toutes ses corrections `ajouter` : une relecture, un seul appel d'écriture. Rend vrai quand cet appel a levé. */
async function ajouterAuComposant(
  layer: string,
  groupe: readonly Correction[],
  modeles: ReadonlyMap<string, ModeleDeRegles>,
  port: PortDEcritureDesRegles,
  annoncer: Annonce,
  ecrites: string[],
  sautees: ReglesSautees[],
): Promise<boolean> {
  let ecritureLancee = false;
  const sauteTout = (motif: MotifDeReglesSaute): void => { for (const { id } of groupe) sautees.push({ id, motif }); };
  try {
    const composant = layer ? await port.composant(layer) : null;
    if (!composant) { sauteTout('objet-change'); return false; }
    const releve = await port.releve(composant);
    const conteneur = await port.conteneur(composant);
    if (!conteneur) { sauteTout('objet-change'); return false; }
    const presentes = await port.presentes(composant);
    const aPoser: Correction[] = [];
    const aSauter: Correction[] = [];
    const retenus: ModeleDeRegles[] = [];
    for (const correction of groupe) {
      const modele = modeles.get(correction.id);
      const manquantes = modele ? reglesManquantes(modele, presentes) : null;
      if (manquantes && nombreDeRegles(manquantes) > 0) { aPoser.push(correction); retenus.push(manquantes); } else aSauter.push(correction);
    }
    if (aPoser.length > 0) {
      const { sources } = await port.resoudre(releve);
      if (!sources) { sauteTout('erreur'); return false; }
      ecritureLancee = true;
      await port.ajouter(conteneur, reglesManquantes(fusionner(retenus), presentes), sources, annoncer);
    }
    for (const { id } of aSauter) sautees.push({ id, motif: 'objet-change' });
    for (const { id } of aPoser) ecrites.push(id);
    return false;
  } catch {
    sauteTout('erreur');
    return ecritureLancee;
  }
}
