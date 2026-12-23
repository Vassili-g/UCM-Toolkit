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
 * Le socle rappelle la garde synchrone après sa préparation. Sans déclaration UCM ni case des règles cochée, la correction
 * saute `non-ucm`, une cible modifiée saute `objet-change`.
 */
import { lireLesReglesDUsage } from './configuration';
import type { Correction } from '@ucm-kit/core/controles';
import { CALQUES_DU_KIT_DE_REGLES, TAGS_DES_REGLES, nomCompacte, documentEnUcmComplet } from '@ucm-kit/core/referentiel';
import { extractRules, orphelinsDeLaPage, porteLeNom, rulesContainerOwner } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import type { ReleveDeSource } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import type { Annonce } from 'ucm-plugin-socle/src/composant/annonce';
import { analyserLeComposant } from 'ucm-plugin-socle/src/composant/contract/exportComponent';
import { ajouterLesRegles, CreationInterrompue, creerLesRegles, creerLesReglesEnUnGeste, nommerLeConteneur, ObjetChange, VarianteFixeAbsente, remplirLeChoixIcone, retirerLaRegleFixe } from 'ucm-plugin-socle/src/composant/template/ecriture';
import type { CibleDeCreation } from 'ucm-plugin-socle/src/composant/template/ecriture';
import { reglesIconesDuBloc } from '../regles';
import { textOfLayer } from 'ucm-plugin-socle/src/composant/contract/extractRules';
import { regleFixeDuBloc, etatDuChoixIcone, nombreDeRegles, piecesAPoser, reglesManquantes } from 'ucm-plugin-socle/src/composant/template/modele';
import type { ModeleDeRegles, PieceAPoser, SectionDeModele } from 'ucm-plugin-socle/src/composant/template/modele';
import { chercherLaSourceDansLeDocument, resoudreLesSources, sourcesDeLaPiece } from 'ucm-plugin-socle/src/composant/template/sources';
import type { ResolutionDeSources } from 'ucm-plugin-socle/src/composant/template/sources';

import { ciblesPresentes, modelesDeLAnalyse } from '../regles';
import type { OperationDeRegles } from '../regles';

export type MotifDeReglesSaute = 'objet-change' | 'instance-remplie' | 'erreur' | 'conteneur-reste' | 'non-ucm';

/** `cause` : le message de l'écriture qui a levé, quand ce n'est ni un objet changé ni un refus de relecture ; le résumé du lot le cite. */
export interface ReglesSautees { readonly id: string; readonly motif: MotifDeReglesSaute; readonly instancesRestantes?: number; readonly cause?: string }

/** Un bloc de règles que l'écriture a posé ou complété : le composant qui le porte, ce qui lui est arrivé et le nombre de règles posées. */
export interface BlocDeReglesEcrit {
  readonly composant: string;
  readonly nom: string;
  readonly sorte: 'cree' | 'rempli' | 'ajoute' | 'regle-remplie';
  readonly regles: number;
}

export interface ResultatDEcritureDesRegles {
  /** Les identifiants des corrections écrites. */
  readonly ecrites: string[];
  readonly sautees: ReglesSautees[];
  /** Les blocs écrits ; absent quand aucun ne l'est. */
  readonly blocs?: readonly BlocDeReglesEcrit[];
  /**
   * Présent quand une écriture interrompue laisse un conteneur créé, touche une instance collée ou ne garantit pas son nettoyage.
   */
  readonly peutAvoirEcrit?: true;
}

type Composant = ComponentNode | ComponentSetNode;

/** Ce que l'écriture demande à Figma : les doubles des tests le remplacent. */
export interface PortDEcritureDesRegles {
  architectureUcm?(): boolean;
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
  nommerLOrphelin?(composant: Composant, valider?: () => void): Promise<boolean>;
}

function pageDe(node: BaseNode): PageNode {
  let courant: BaseNode | null = node;
  while (courant && courant.type !== 'PAGE') courant = courant.parent;
  return (courant as PageNode | null) ?? figma.currentPage;
}

const PORT_DE_FIGMA: PortDEcritureDesRegles = {
  architectureUcm: architectureUcmDeFigma,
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
    return conteneurSansAttendre(composant);
  },
  resoudre: resoudreLesSources,
  creer: creerLesRegles,
  ajouter: ajouterLesRegles,
  async pieces(composant) {
    const analyse = await analyserLeComposant(async () => {}, { composant, page: pageDe(composant), publier: false });
    return analyse.etat === 'calculee' ? piecesAPoser(analyse.interne) : [];
  },
  creerEnUnGeste: creerLesReglesEnUnGeste,
  async nommerLOrphelin(composant, valider) {
    const orphelins = orphelinsDeLaPage(pageDe(composant));
    if (orphelins.length !== 1) return false;
    return nommerLeConteneur(orphelins[0], composant.name, () => {
      valider?.();
      const courants = orphelinsDeLaPage(pageDe(composant));
      if (courants.length !== 1 || courants[0].id !== orphelins[0].id || conteneurSansAttendre(composant)) throw new Error('objet-change');
    });
  },
};

function architectureUcmDeFigma(): boolean {
  return documentEnUcmComplet(figma.root) || lireLesReglesDUsage(figma);
}

/** Même propriétaire que la lecture des règles, sans lecture asynchrone avant la pose. */
function conteneurSansAttendre(composant: Composant): InstanceNode | null {
  const page = pageDe(composant);
  const porteurs = new Set<string>();
  for (const texte of page.findAll((node) => node.type === 'TEXT')) {
    if (!porteLeNom(texte, CALQUES_DU_KIT_DE_REGLES.nomDuComposant)) continue;
    for (let parent = texte.parent; parent && parent !== page; parent = parent.parent) {
      if (parent.type === 'INSTANCE') porteurs.add(parent.id);
    }
  }
  return page.findAll((node) => node.type === 'INSTANCE').find((node) =>
    porteurs.has(node.id) && rulesContainerOwner(node as InstanceNode) === nomCompacte(composant.name)) as InstanceNode | undefined ?? null;
}

function estUcm(port: PortDEcritureDesRegles): boolean {
  // Les ports de test sans document fournissent seulement les opérations qu'ils éprouvent.
  return port.architectureUcm?.() ?? (typeof figma === 'undefined' ? true : architectureUcmDeFigma());
}

function relireSansAttendre(composant: Composant, nom: string, port: PortDEcritureDesRegles): MotifDeReglesSaute | null {
  if (!estUcm(port)) return 'non-ucm';
  if (composant.removed || composant.name !== nom) return 'objet-change';
  return null;
}

/** Les modèles réunis par tag, séparateurs laissés à `reglesManquantes`. */
function fusionner(modeles: readonly ModeleDeRegles[]): ModeleDeRegles {
  const sections = new Map<SectionDeModele['tag'], SectionDeModele>();
  for (const modele of modeles) {
    for (const section of reglesManquantes(modele, new Set()).sections) {
      const precedente = sections.get(section.tag);
      sections.set(section.tag, { tag: section.tag, elements: [...(precedente?.elements ?? []), ...section.elements] });
    }
  }
  return { nom: modeles[0]?.nom ?? '', sections: [...sections.values()].sort((a, b) => TAGS_DES_REGLES.indexOf(a.tag) - TAGS_DES_REGLES.indexOf(b.tag)) };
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
  const blocs: BlocDeReglesEcrit[] = [];
  const ajouts = new Map<string, Correction[]>();
  const iconesCreees = new Set<string>();
  const iconesRemplies = new Set<string>();
  let peutAvoirEcrit = false;
  for (const correction of corrections) {
    if (correction.sorte !== 'regles') continue;
    const saute = (motif: MotifDeReglesSaute): void => { sautees.push({ id: correction.id, motif }); };
    let ecritureLancee = false;
    let refusFinal: MotifDeReglesSaute | null = null;
    const operation = correction.apres.nom as OperationDeRegles;
    if (operation === 'ajouter') {
      const layer = correction.cible.layer ?? '';
      ajouts.set(layer, [...(ajouts.get(layer) ?? []), correction]);
      continue;
    }
    try {
      if (!estUcm(port)) { saute('non-ucm'); continue; }
      const composant = correction.cible.layer ? await port.composant(correction.cible.layer) : null;
      if (!composant) { saute('objet-change'); continue; }
      const nom = composant.name;
      const valider = (): void => {
        refusFinal = relireSansAttendre(composant, nom, port);
        if (refusFinal) throw new Error(refusFinal);
      };
      const releve = await port.releve(composant);
      if (operation === 'choix-icone') {
        const conteneur = await port.conteneur(composant);
        if (!conteneur || !correction.apres.cle) { saute('objet-change'); continue; }
        const validerLeChoix = (): void => {
          valider();
          if (correction.cible.layers?.[0] && correction.aRelire.reference && !regleFixeDuBloc(conteneur, correction.cible.layers[0], correction.aRelire.reference)) throw new ObjetChange();
        };
        validerLeChoix();
        const nature = correction.cible.champ === 'taille' ? 'taille' : 'icone';
        const reponse = correction.apres.valeur === 'strict' ? 'strict' : 'modifiable';
        const trouver = (): InstanceNode[] => reglesIconesDuBloc(conteneur).filter((r) => textOfLayer(r, CALQUES_DU_KIT_DE_REGLES.icone) === correction.apres.cle);
        const cle = `${composant.id}:${correction.apres.cle}`;
        const candidates = trouver();
        const regle = candidates[0];
        if (candidates.length > 1 || (correction.avant ? regle?.id !== correction.avant : regle && !iconesCreees.has(cle))) { saute('objet-change'); continue; }
        if (regle) {
          const attendu = correction.avant ? correction.aRelire.avant ?? undefined : etatDuChoixIcone(regle, nature);
          await remplirLeChoixIcone(regle, nature, reponse, attendu, () => { validerLeChoix(); if (trouver()[0]?.id !== regle.id) throw new ObjetChange(); }, () => { ecritureLancee = true; });
          if (!iconesRemplies.has(cle) && !iconesCreees.has(cle)) {
            blocs.push({ composant: composant.id, nom, sorte: 'regle-remplie', regles: 1 }); iconesRemplies.add(cle);
          }
        } else {
          if (correction.avant) { saute('objet-change'); continue; }
          const { sources } = await port.resoudre(releve);
          if (!sources) { saute('erreur'); continue; }
          const modele: ModeleDeRegles = { nom, sections: [{ tag: 'icons', elements: [{ genre: 'regle', tag: 'icons', icone: correction.apres.cle, choixIcone: { nature, reponse } }] }] };
          ecritureLancee = true;
          if (trouver().length > 0) throw new ObjetChange();
          await port.ajouter(conteneur, modele, sources, annoncer, validerLeChoix);
          iconesCreees.add(cle);
          blocs.push({ composant: composant.id, nom, sorte: 'ajoute', regles: 1 });
        }
        if (correction.cible.layers?.[0] && correction.aRelire.reference) await retirerLaRegleFixe(conteneur, correction.cible.layers[0], correction.aRelire.reference, valider);
        ecrites.push(correction.id);
        continue;
      }
      const seulementInternes = operation === 'creer-internes';
      if (operation !== 'creer' && operation !== 'remplir' && !seulementInternes) {
        saute(releve.conteneurDuComposant ? 'instance-remplie' : 'objet-change');
        continue;
      }
      if (releve.conteneurDuComposant !== seulementInternes) { saute('objet-change'); continue; }
      // `remplir` écrit le nom dans le conteneur que l'analyse a vu au nom vide ou marqué, sans toucher à ses règles ; un conteneur que
      // rien d'autre n'occupe reçoit en plus le modèle, comme `creer`. Si la page n'en porte plus un seul, rien ne s'écrit.
      if (operation === 'remplir' && !releve.conteneurVierge) {
        if (await port.nommerLOrphelin?.(composant, valider)) {
          ecrites.push(correction.id);
          blocs.push({ composant: composant.id, nom, sorte: 'rempli', regles: 0 });
        } else saute('objet-change');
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
      // Les pièces dont la pose renonce : leur bloc n'est pas à compter.
      const ecartees = new Set<CibleDeCreation>();
      for (const cible of cibles) {
        const nomCible = cible.composant.name;
        cible.valider = () => {
          valider();
          const changement = relireSansAttendre(cible.composant, nomCible, port)
            ?? (cible.composant.parent && conteneurSansAttendre(cible.composant) ? 'objet-change' : null);
          if (cible.composant !== composant && changement === 'objet-change') { ecartees.add(cible); return false; }
          refusFinal = changement;
          if (refusFinal) throw new Error(refusFinal);
        };
      }
      ecritureLancee = true;
      if ((seulementInternes || cibles.length > 1) && port.creerEnUnGeste) {
        const resultat = await port.creerEnUnGeste(cibles, annoncer);
        if (resultat.conteneurs.length === 0) { saute('objet-change'); continue; }
      } else await port.creer(cibles[0].composant, cibles[0].modele, cibles[0].sources, annoncer, cibles[0].valider);
      ecrites.push(correction.id);
      for (const cible of cibles) {
        if (ecartees.has(cible)) continue;
        const sorte = operation === 'remplir' && cible.composant === composant ? 'rempli' : 'cree';
        blocs.push({ composant: cible.composant.id, nom: cible.composant.name, sorte, regles: nombreDeRegles(cible.modele) });
      }
    } catch (erreur) {
      if (erreur instanceof Error && erreur.message === 'objet-change') refusFinal = 'objet-change';
      const interruption = erreur instanceof CreationInterrompue ? erreur : null;
      if (interruption?.cause instanceof ObjetChange) refusFinal = 'objet-change';
      if (operation === 'choix-icone') {
        saute(refusFinal ?? 'erreur');
        if (ecritureLancee) peutAvoirEcrit = true;
        continue;
      }
      if (ecritureLancee && (!interruption || interruption.instancesRestantes > 0)) {
        sautees.push({ id: correction.id, motif: 'conteneur-reste', ...(interruption ? { instancesRestantes: interruption.instancesRestantes } : {}) });
        peutAvoirEcrit = true;
      } else {
        saute(refusFinal ?? 'erreur');
        if (ecritureLancee && interruption && interruption.instancesColleesTouchees > 0) peutAvoirEcrit = true;
      }
    }
  }
  for (const [layer, groupe] of ajouts) {
    if (await ajouterAuComposant(layer, groupe, modeles, port, annoncer, ecrites, sautees, blocs)) peutAvoirEcrit = true;
  }
  return { ecrites, sautees, ...(blocs.length > 0 ? { blocs } : {}), ...(peutAvoirEcrit ? { peutAvoirEcrit } : {}) };
}

/**
 * Le bloc de règles de chacun de ces composants, quand sa page en porte un : de quoi le montrer dans Figma. La page se charge avant
 * d'être lue, car le bloc d'une pièce interne est souvent ailleurs que le composant analysé.
 */
export async function blocsDeReglesDe(composants: readonly string[]): Promise<string[]> {
  const blocs: string[] = [];
  for (const id of composants) {
    const composant = await PORT_DE_FIGMA.composant(id);
    if (!composant) continue;
    await pageDe(composant).loadAsync();
    const bloc = conteneurSansAttendre(composant);
    if (bloc) blocs.push(bloc.id);
  }
  return blocs;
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
  blocs: BlocDeReglesEcrit[],
): Promise<boolean> {
  let ecritureLancee = false;
  let refusFinal: MotifDeReglesSaute | null = null;
  const sauteTout = (motif: MotifDeReglesSaute): void => { for (const { id } of groupe) sautees.push({ id, motif }); };
  try {
    if (!estUcm(port)) { sauteTout('non-ucm'); return false; }
    const composant = layer ? await port.composant(layer) : null;
    if (!composant) { sauteTout('objet-change'); return false; }
    const nom = composant.name;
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
      const manquantes = reglesManquantes(fusionner(retenus), presentes);
      const resultat = await port.ajouter(conteneur, manquantes, sources, annoncer, () => {
        refusFinal = relireSansAttendre(composant, nom, port);
        if (!refusFinal && composant.parent && conteneurSansAttendre(composant)?.id !== conteneur.id) refusFinal = 'objet-change';
        if (refusFinal) throw new Error(refusFinal);
      });
      // Un double de test ne rend rien : le modèle demandé donne alors le nombre.
      blocs.push({ composant: composant.id, nom, sorte: 'ajoute', regles: resultat?.regles ?? nombreDeRegles(manquantes) });
    }
    for (const { id } of aSauter) sautees.push({ id, motif: 'objet-change' });
    for (const { id } of aPoser) ecrites.push(id);
    return false;
  } catch (erreur) {
    if (erreur instanceof ObjetChange) refusFinal = 'objet-change';
    const cause = !refusFinal && erreur instanceof Error && erreur.message !== '' ? erreur.message : undefined;
    if (cause === undefined) sauteTout(refusFinal ?? 'erreur');
    else for (const { id } of groupe) sautees.push({ id, motif: 'erreur', cause });
    return ecritureLancee && !refusFinal && !(erreur instanceof VarianteFixeAbsente);
  }
}
