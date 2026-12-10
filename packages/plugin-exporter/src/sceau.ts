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
import { creerCessionDeLaProjection, projeterLeComposant, type PortDeLaProjection } from 'ucm-plugin-socle/src/sceau/projectionDuComposant';
import { DECLARATION_NON_LISIBLE } from './connexion';
import type { JugementTransmis } from './messages';
import { TEXTES } from './ui/textes';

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
  readonly removed?: boolean;
  exportAsync(reglages: { format: 'JSON_REST_V1' }): Promise<unknown>;
}

/** Les maîtres locaux des pièces et de leurs propres pièces, une fois chacun. Un maître de library ne change pas ici. */
export async function maitresLocauxDe(composant: ComponentNode | ComponentSetNode): Promise<(ComponentNode | ComponentSetNode)[]> {
  const vus = new Set<string>([composant.id]);
  const maitres: (ComponentNode | ComponentSetNode)[] = [];
  const pile: BaseNode[] = [composant];
  while (pile.length > 0) {
    const noeud = pile.pop()!;
    if ('children' in noeud) pile.push(...noeud.children);
    if (noeud.type !== 'INSTANCE') continue;
    const principal = await noeud.getMainComponentAsync();
    const maitre = principal?.parent?.type === 'COMPONENT_SET' ? principal.parent : principal;
    if (!maitre || maitre.remote || vus.has(maitre.id)) continue;
    vus.add(maitre.id);
    maitres.push(maitre);
    pile.push(maitre);
  }
  return maitres;
}

/**
 * Ce que la relecture du composant affiché compare d'une fois à l'autre (case 7.1), ou `null` si un export lève : le sceau
 * et les clés d'Ignorer, que l'export ne porte pas, puis l'export JSON du composant et de chaque maître local de ses pièces.
 * Un seul appel à Figma par nœud remplace les lectures propriété par propriété de la projection. La signature ne juge rien :
 * une signature changée relance l'analyse, qui recalcule l'empreinte du sceau.
 */
export async function signatureDuDessin(racine: RacineDuDocument, noeud: NoeudDuSceau & NoeudExportable, maitres: readonly NoeudExportable[]): Promise<string | null> {
  try {
    const parties = [noeud.getSharedPluginData(ESPACE_ARCHITECT, CLE_DU_SCEAU), racine.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.ignorer)];
    for (const exporte of [noeud, ...maitres]) parties.push(exporte.removed ? 'retiré' : JSON.stringify(await exporte.exportAsync({ format: 'JSON_REST_V1' })));
    return parties.join('\n');
  } catch {
    return null;
  }
}

/** Relit le sceau et les clés d'Ignorer, projette le composant Figma et compare son empreinte au sceau. Ne lève jamais. */
export async function verdictDuComposant(racine: RacineDuDocument, noeud: NoeudDuSceau, port: PortDeLaProjection): Promise<VerdictDuSceau> {
  try {
    const lu = lireLeSceau(noeud.getSharedPluginData(ESPACE_ARCHITECT, CLE_DU_SCEAU));
    if (lu.etat !== 'courant') return lu.etat;
    return verdictDuSceau(lu, {
      empreinte: empreinteDuComposant(await projeterLeComposant(noeud, port, creerCessionDeLaProjection())),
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
