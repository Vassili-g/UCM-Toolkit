/**
 * Ce que l'Exporter lit du sceau de validation qu'Architect range sur un composant (P34), sans rien écrire dans le document.
 *
 * Seul un fichier déclaré `ucm` exige le sceau : sans déclaration ou déclaré `libre`, rien ne se lit ni ne se calcule. Une déclaration
 * illisible ou d'une version future refuse, car le fichier peut être en structure UCM. Le verdict compare l'empreinte du composant Figma,
 * les clés d'Ignorer actuelles et les versions de l'empreinte et du moteur de validation à celles du sceau. Une clé
 * d'Ignorer illisible ne se lit pas : le verdict est alors `illisible`.
 */
import {
  CLE_DU_SCEAU, VERSION_DE_L_EMPREINTE, VERSION_DU_MOTEUR_DE_VALIDATION,
  empreinteDuComposant, lireLeSceau, verdictDuSceau, type VerdictDuSceau,
} from '@ucm-kit/core/protocoles';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT, architectureDuDocument, type RacineDuDocument } from '@ucm-kit/core/referentiel';
import { lireLesIgnores } from 'ucm-plugin-socle/src/sceau/ignores';
import { executerAuPlus } from 'ucm-plugin-socle/src/composant/analyse/limiteur';
import { attendrePourLaMesure, mesurerSousCompteur } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { creerCessionDeLaProjection, projeterLeComposant, type PortDeLaProjection } from 'ucm-plugin-socle/src/sceau/projectionDuComposant';
import { DECLARATION_NON_LISIBLE } from './connexion';
import type { JugementTransmis } from './messages';
import { TEXTES } from './ui/textes';
import { ceder } from './cession';

/** Le nœud qui porte le sceau : le component set ou le composant autonome, en lecture seule. */
export interface NoeudDuSceau {
  getSharedPluginData(espace: string, cle: string): string;
}

/** `sceau` : le fichier est en structure UCM ; `declaration-illisible` : la déclaration est illisible ou future. */
export type ExigenceDeSceau = 'aucune' | 'sceau' | 'declaration-illisible';

/** La seule lecture de la déclaration du fichier ; une lecture qui lève compte comme une déclaration illisible. */
export function exigenceDeSceau(racine: RacineDuDocument): ExigenceDeSceau {
  try {
    const declaration = architectureDuDocument(racine);
    if (declaration === 'ucm') return 'sceau';
    return declaration === 'illisible' || declaration === 'future' ? 'declaration-illisible' : 'aucune';
  } catch {
    return 'declaration-illisible';
  }
}

/** Un nœud que Figma exporte en JSON : le composant affiché ou le maître local d'une de ses pièces. */
export interface NoeudExportable {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly key?: string;
  readonly description?: string;
  readonly componentPropertyDefinitions?: unknown;
  readonly defaultVariant?: { readonly id?: string; readonly name?: string };
  readonly children?: readonly NoeudExportable[];
  readonly removed?: boolean;
  exportAsync(reglages: { format: 'JSON_REST_V1' }): Promise<unknown>;
}

/**
 * Les maîtres locaux des pièces et de leurs propres pièces, une fois chacun. Un maître de library ne change pas ici.
 * Les maîtres d'une vague se demandent ensemble : à la suite, un Button de 90 variantes en attend 484.
 * Une instance dont Figma ne rend pas le maître est sautée : les maîtres des autres pièces restent surveillés.
 */
export async function maitresLocauxDe(composant: ComponentNode | ComponentSetNode): Promise<(ComponentNode | ComponentSetNode)[]> {
  const vus = new Set<string>([composant.id]);
  const maitres: (ComponentNode | ComponentSetNode)[] = [];
  let vague: BaseNode[] = [composant];
  while (vague.length > 0) {
    const instances: InstanceNode[] = [];
    while (vague.length > 0) {
      const noeud = vague.pop()!;
      if ('children' in noeud) vague.push(...noeud.children);
      if (noeud.type === 'INSTANCE') instances.push(noeud);
    }
    const principaux = await Promise.all(instances.map((instance) =>
      attendrePourLaMesure(() => instance.getMainComponentAsync(), 'parallele', undefined, 'getMainComponentAsync').catch(() => null)));
    vague = [];
    for (const principal of principaux) {
      const maitre = principal?.parent?.type === 'COMPONENT_SET' ? principal.parent : principal;
      if (!maitre || maitre.remote || vus.has(maitre.id)) continue;
      vus.add(maitre.id);
      maitres.push(maitre);
      vague.push(maitre);
    }
  }
  return maitres;
}

/** Les champs hors des variantes que l'analyse et la projection du sceau lisent, ou `null` si une lecture lève. */
export function enteteDuDessin(racine: RacineDuDocument, noeud: NoeudDuSceau & NoeudExportable, maitres: readonly NoeudExportable[]): string | null {
  try {
    return JSON.stringify([
      noeud.getSharedPluginData(ESPACE_ARCHITECT, CLE_DU_SCEAU),
      racine.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.ignorer),
      ...[noeud, ...maitres].map((sujet) => sujet.removed ? 'retiré' : sujet.type === 'COMPONENT_SET' ? {
        id: sujet.id, key: sujet.key, type: sujet.type, name: sujet.name, description: sujet.description,
        componentPropertyDefinitions: sujet.componentPropertyDefinitions,
        defaultVariant: sujet.defaultVariant && { id: sujet.defaultVariant.id, name: sujet.defaultVariant.name },
        enfants: sujet.children?.map((enfant) => enfant.id),
      } : { id: sujet.id, type: sujet.type }),
    ]);
  } catch { return null; }
}

/** La signature d'une variante ou d'un maître autonome, dans une tâche propre ; un nœud retiré n'est jamais exporté. */
export async function signatureDUneVariante(noeud: NoeudExportable, pause = ceder): Promise<string | null> {
  try {
    await pause();
    if (noeud.removed) return 'retiré';
    if (noeud.type === 'COMPONENT_SET') return null;
    const lu = await attendrePourLaMesure(() => noeud.exportAsync({ format: 'JSON_REST_V1' }), 'parallele', undefined, 'exportAsync');
    return mesurerSousCompteur('msTexteDuDessin', () => JSON.stringify(lu));
  } catch { return null; }
}

/**
 * Signature en mémoire, sans jugement ni écriture. Chaque variante et chaque maître local s'exportent dans une tâche propre,
 * plusieurs exports en vol ; le texte garde l'ordre du dessin. Une partie illisible, ou une `pause` qui lève, arrête les départs.
 * Une différence relance l'analyse, qui recalcule l'empreinte du sceau.
 */
export async function signatureDuDessin(racine: RacineDuDocument, noeud: NoeudDuSceau & NoeudExportable, maitres: readonly NoeudExportable[],
  options: {
    pause?: () => Promise<void>;
    retenir?: (noeud: NoeudExportable, signature: string) => void;
    avancer?: (fait: number, total: number) => void;
  } = {}): Promise<string | null> {
  try {
    const entete = enteteDuDessin(racine, noeud, maitres);
    if (entete === null) return null;
    const aLire = [noeud, ...maitres].flatMap((sujet): readonly (NoeudExportable | null)[] =>
      sujet.removed ? [null] : sujet.type === 'COMPONENT_SET' ? sujet.children ?? [] : [sujet]);
    let faites = 0;
    const { resultats } = await executerAuPlus(aLire, async (partie) => {
      const signature = partie === null ? 'retiré' : await signatureDUneVariante(partie, options.pause);
      if (signature === null) throw new Error('partie du dessin illisible');
      if (partie !== null) options.retenir?.(partie, signature);
      options.avancer?.(++faites, aLire.length);
      return signature;
    });
    return [entete, ...resultats].join('\n');
  } catch { return null; }
}

/**
 * Relit le sceau et les clés d'Ignorer, projette le composant Figma et compare son empreinte au sceau. Ne lève jamais : un `jeton`
 * levé arrête la projection et rend `illisible`, que l'appelant écarte en lisant son annulation.
 */
export async function verdictDuComposant(racine: RacineDuDocument, noeud: NoeudDuSceau, port: PortDeLaProjection, jeton?: { readonly leve: boolean }): Promise<VerdictDuSceau> {
  try {
    const lu = lireLeSceau(noeud.getSharedPluginData(ESPACE_ARCHITECT, CLE_DU_SCEAU));
    if (lu.etat !== 'courant') return lu.etat;
    return verdictDuSceau(lu, {
      empreinte: empreinteDuComposant(await projeterLeComposant(noeud, port, creerCessionDeLaProjection(undefined, jeton))),
      ignores: lireLesIgnores({ root: racine }, true),
      empreinteVersion: VERSION_DE_L_EMPREINTE,
      moteurVersion: VERSION_DU_MOTEUR_DE_VALIDATION,
    });
  } catch {
    return 'illisible';
  }
}

/**
 * Ce que l'analyse d'un composant retient du sceau, pour le pied (case 4.4 de P23) : `exempte` hors structure UCM,
 * `declaration-illisible` pour une déclaration illisible ou future, sinon le verdict du sceau.
 */
export type JugementDuSceau =
  | { readonly etat: 'exempte' }
  | { readonly etat: 'declaration-illisible' }
  | { readonly etat: 'verdict'; readonly verdict: VerdictDuSceau };

/** Le texte du refus que ce jugement impose à l'export, ou `null` quand l'export passe. Un refus de déclaration ne nomme pas le sceau. */
export function texteDuRefus(jugement: JugementDuSceau): string | null {
  if (jugement.etat === 'exempte') return null;
  if (jugement.etat === 'declaration-illisible') return DECLARATION_NON_LISIBLE;
  return jugement.verdict === 'valide' ? null : TEXTES.publication.sceau[jugement.verdict].complet;
}

/** Ce que l'interface apprend du jugement, ou `null` hors structure UCM : le pied n'a rien à dire du sceau. */
export function jugementTransmis(jugement: JugementDuSceau): JugementTransmis | null {
  if (jugement.etat === 'exempte') return null;
  if (jugement.etat === 'declaration-illisible') return 'declaration-illisible';
  return jugement.verdict;
}
