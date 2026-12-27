/**
 * Le domaine `rapport` : la description du composant que le designer joint à un signalement.
 *
 * `preparer-le-rapport` lit le nœud du sujet et sa page, puis rend sa capture (`capturerLeComposant`) en JSON, sans les
 * imports de library que l'analyse a faits. Lecture seule : rien ne s'écrit dans le document. Un nœud absent ou dont la lecture
 * lève rend `rapport-echoue`. La trace de la dernière analyse de ce nœud (durée de chaque étape, comptes) s'y joint sous `mesure`. La capture porte des données du document : elle part
 * vers l'interface, qui la propose en téléchargement, et nulle part ailleurs.
 * `preparer-le-rapport-de-tokens` rend `mesuresDuModeTokens()` (des durées et des comptes d'appels), les justifications des ignorés, puis de
 * quoi rejouer le moteur hors de Figma : le catalogue des variables (noms, valeurs, alias, scopes), les déclarations rangées et les styles
 * locaux. Ces données se lisent à la demande du rapport par les accès de `lire-structure` ; le message `structure` n'en grossit pas. Une
 * lecture refusée ou qui lève laisse sa clé à `null` avec sa raison, et le rapport part quand même.
 */
import type { DemandeDeRapport } from '../messages/rapport';
import { pageDuNoeud, traceDeLaDerniereAnalyse } from './analyse';
import { capturerLeComposant, mesuresDuModeTokens } from './capture';
import type { Contexte, Traiter } from './contexte';
import { lireLesIgnores, lireLesJustificationsDesIgnores } from 'ucm-plugin-socle/src/sceau/ignores';
import type { CatalogueDeReference, ChoixDePaire, ChoixDesJeux, DossierDeComposants, RegleDAlias, StyleLocalLu } from '@ucm-kit/core/controles';
import { ACCES_DE_FIGMA, catalogueDeLaDerniereLectureLibre, type Acces } from './structure';

export const TYPES: readonly DemandeDeRapport['type'][] = ['preparer-le-rapport', 'preparer-le-rapport-de-tokens'];

async function preparer(demande: number, sujet: string, { figma, envoyer }: Contexte): Promise<void> {
  try {
    const noeud = await figma.getNodeByIdAsync(sujet);
    if (noeud === null) {
      envoyer({ type: 'rapport-echoue', demande });
      return;
    }
    // Un variant se capture avec son jeu, comme l'analyse le lit.
    const jeu = noeud.type === 'COMPONENT' && noeud.parent?.type === 'COMPONENT_SET' ? noeud.parent : noeud;
    const page = pageDuNoeud<PageNode>(jeu, figma.currentPage);
    const capture = await capturerLeComposant(figma, { jeu, page, imports: null });
    const mesure = traceDeLaDerniereAnalyse(jeu.id) ?? traceDeLaDerniereAnalyse(sujet);
    envoyer({ type: 'rapport-pret', demande, capture: JSON.stringify({ ...capture, ...(mesure ? { mesure } : {}) }) });
  } catch {
    envoyer({ type: 'rapport-echoue', demande });
  }
}

/** La raison d'une lecture qui n'a rien rendu : le message de l'erreur, ou `absente` quand l'accès n'existe pas ou rend `null`. */
const raisonDe = (erreur: unknown): string => (erreur instanceof Error && erreur.message !== '' ? erreur.message : 'lecture-levee');

/** Les déclarations rangées dans le fichier ; une valeur `null` dit une lecture impossible, détaillée dans `raisons`. */
export interface DeclarationsDuRapport {
  readonly architecture: 'ucm' | 'libre' | null;
  readonly reglesDAlias: readonly RegleDAlias[] | null;
  readonly choixDePaires: readonly ChoixDePaire[] | null;
  readonly choixDesJeux: ChoixDesJeux | null;
  /** Les dossiers de composants cochés ; absent sans réponse. */
  readonly dossiersDeComposants?: readonly DossierDeComposants[];
  readonly raisons?: Record<string, string>;
}

export interface DonneesDuRapport {
  readonly catalogue: CatalogueDeReference | null;
  /** `analyse` : le catalogue de la dernière lecture de structure, qui a produit les constats ; `relecture` : Figma relu pour le rapport. */
  readonly catalogueSource?: 'analyse' | 'relecture';
  readonly catalogueRaison?: string;
  readonly declarations: DeclarationsDuRapport;
  readonly styles: readonly StyleLocalLu[] | null;
  readonly stylesRaison?: string;
}

/**
 * Lit ce qui permet de rejouer les contrôles hors de Figma, par les accès de `lire-structure`. Le catalogue pris est d'abord celui de la
 * dernière lecture hors UCM (`gardé`, `catalogueSource: 'analyse'`) : relire Figma prend plus de 2 minutes sur une grande library. Absent
 * ou périmé, le sandbox relit les variables sous la forme du mode libre (`'relecture'`). Chaque lecture est isolée : une qui lève ne
 * retire pas les autres.
 */
export async function lireLesDonneesDuRapport(acces: Acces, contexte: Contexte, garde: CatalogueDeReference | null = catalogueDeLaDerniereLectureLibre()): Promise<DonneesDuRapport> {
  const raisons: Record<string, string> = {};
  const lire = <T>(cle: string, lecteur: (() => T | null | undefined) | undefined): T | null => {
    if (!lecteur) { raisons[cle] = 'absente'; return null; }
    try {
      const lu = lecteur();
      if (lu === null || lu === undefined) { raisons[cle] = 'absente'; return null; }
      return lu;
    } catch (erreur) { raisons[cle] = raisonDe(erreur); return null; }
  };
  let catalogue: CatalogueDeReference | null = null;
  let catalogueRaison: string | undefined;
  let catalogueSource: 'analyse' | 'relecture' | undefined;
  if (garde) { catalogue = garde; catalogueSource = 'analyse'; }
  else {
    try {
      catalogue = (await acces.catalogueLibre?.(contexte)) ?? null;
      if (catalogue === null) catalogueRaison = 'absente'; else catalogueSource = 'relecture';
    } catch (erreur) { catalogueRaison = raisonDe(erreur); }
  }
  let styles: readonly StyleLocalLu[] | null = null;
  let stylesRaison: string | undefined;
  try {
    styles = (await acces.styles?.(contexte)) ?? null;
    if (styles === null) stylesRaison = 'absente';
  } catch (erreur) { stylesRaison = raisonDe(erreur); }
  const architecture = lire<'ucm' | 'libre'>('architecture', acces.horsUcm ? () => (acces.horsUcm!(contexte) ? 'libre' : 'ucm') : undefined);
  let dossiersDeComposants: readonly DossierDeComposants[] | null = null;
  try { dossiersDeComposants = acces.dossiersDeComposants?.(contexte) ?? null; } catch (erreur) { raisons.dossiersDeComposants = raisonDe(erreur); }
  const declarations: DeclarationsDuRapport = {
    architecture,
    reglesDAlias: lire('reglesDAlias', acces.reglesDAlias && (() => acces.reglesDAlias!(contexte))),
    choixDePaires: lire('choixDePaires', acces.choixDePaires && (() => acces.choixDePaires!(contexte))),
    choixDesJeux: lire('choixDesJeux', acces.choixDesJeux && (() => acces.choixDesJeux!(contexte))),
    ...(dossiersDeComposants === null ? {} : { dossiersDeComposants }),
    ...(Object.keys(raisons).length ? { raisons } : {}),
  };
  return { catalogue, ...(catalogueSource ? { catalogueSource } : {}), ...(catalogueRaison ? { catalogueRaison } : {}), declarations, styles, ...(stylesRaison ? { stylesRaison } : {}) };
}

/** Le rapport joint aux mesures les justifications des ignorés et les données de rejeu, sans écrire dans le document. */
async function preparerLesMesuresDeTokens(demande: number, contexte: Contexte): Promise<void> {
  const { envoyer, figma } = contexte;
  try {
    // Les mesures se prennent avant les lectures du rapport, pour que celles-ci n'entrent pas au journal des phases.
    const mesures = mesuresDuModeTokens();
    const ignores = new Set(lireLesIgnores(figma));
    const justifications = Object.fromEntries(Object.entries(lireLesJustificationsDesIgnores(figma)).filter(([cle]) => ignores.has(cle)));
    const donnees = await lireLesDonneesDuRapport(ACCES_DE_FIGMA, contexte);
    envoyer({ type: 'rapport-de-tokens-pret', demande, mesures: JSON.stringify({ ...mesures, ...(Object.keys(justifications).length ? { justifications } : {}), ...donnees }) });
  } catch {
    envoyer({ type: 'rapport-echoue', demande });
  }
}

export const traiter: Traiter<DemandeDeRapport> = async (demande, contexte) => {
  if (demande.type === 'preparer-le-rapport-de-tokens') {
    await preparerLesMesuresDeTokens(demande.demande, contexte);
    return;
  }
  await preparer(demande.demande, demande.sujet, contexte);
};
