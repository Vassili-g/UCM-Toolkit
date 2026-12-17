/**
 * Les fichiers pour le code que l'Exporter dépose avec `tokens.json` (P52, lot 4.2) : le réglage effectif d'un dépôt, les fichiers
 * qu'il laisse sur la base, l'état de chaque fichier de sortie et les constats à vérifier qu'un refus du kit devient. Les fichiers eux-mêmes
 * viennent de `fichiersDeSortie`, que ce module appelle sans en recopier aucune règle. Aucune lecture : la forge et le stockage sont ceux
 * de l'appelant (`depot.ts`, `config.ts`), et le Worker comme le sandbox exécutent ce code tel quel.
 */
import { champsInvalidesDeLaConfiguration } from '@ucm-kit/core/format';
import { fichiersDeSortie, indexerTokensDtcg } from '@ucm-kit/core/lecteurs/navigateur';
import type { FichierDeSortie, RefusDeSortie, ReglageDeSortie } from '@ucm-kit/core/lecteurs/navigateur';
import type { PointACorriger } from 'ucm-plugin-socle/src/composant/contract/localisation';
import type { VersionDeFichier } from '../forges/forge';
import { TEXTES } from '../ui/textes';
import type { ReleveDesCollections } from './collections';

/** D'où vient le réglage effectif : le `ucm.config.json` du dépôt, qui l'emporte, ou le réglage rangé par le plugin pour ce dépôt. */
export type ProvenanceDesSorties = 'depot' | 'plugin';

/** Le réglage que le plugin range pour un dépôt : l'interrupteur, puis les champs de `ReglageDeSortie` que le designer choisit (`resolution` n'a qu'une valeur). */
export type ReglageDuPlugin = {
  actif: boolean;
  format: ReglageDeSortie['format'];
  decoupage: ReglageDeSortie['decoupage'];
  dossier: string;
};

/** Éteint par défaut : sans geste du designer, la publication ne dépose que `tokens.json`. Le dossier est celui de l'exemple de la recherche (§6.1). */
export const REGLAGE_DU_PLUGIN_PAR_DEFAUT: ReglageDuPlugin = { actif: false, format: 'typescript', decoupage: 'type', dossier: 'src/tokens' };

const enSortie = ({ format, decoupage, dossier }: ReglageDuPlugin): ReglageDeSortie => ({ format, decoupage, resolution: 'valeurs', dossier });

/**
 * Les champs du réglage que `ucm.config.json` refuserait, par la validation du kit : `format`, `decoupage` ou `dossier`. Avec
 * `cheminDesTokens`, un dossier qui donnerait à un fichier unique le chemin de `tokens.json` est refusé aussi.
 */
export function champsInvalidesDuReglage(reglage: ReglageDuPlugin, cheminDesTokens?: string): string[] {
  const { actif: _actif, ...sortie } = reglage;
  return champsInvalidesDeLaConfiguration({ ...(cheminDesTokens === undefined ? {} : { tokens: cheminDesTokens }), sorties: [{ ...sortie, resolution: 'valeurs' }] })
    .map((champ) => champ.replace(/^sorties\[0\]\./, ''));
}

/** Le réglage rangé, ou `null` quand la valeur du stockage n'a pas la forme du réglage : une valeur de stockage ne se suppose jamais de la bonne forme. */
export function reglageDuPluginLisible(valeur: unknown): ReglageDuPlugin | null {
  if (typeof valeur !== 'object' || valeur === null || Array.isArray(valeur)) return null;
  const { actif, format, decoupage, dossier } = valeur as Record<string, unknown>;
  if (typeof actif !== 'boolean' || typeof dossier !== 'string') return null;
  const reglage = { actif, format, decoupage, dossier } as ReglageDuPlugin;
  return champsInvalidesDuReglage(reglage).length === 0 ? reglage : null;
}

/** Un fichier lu sur la base dans le dossier d'une sortie. */
export type FichierExistant = { chemin: string; contenu: string; version: VersionDeFichier };

/**
 * Ce que la lecture du dépôt retient des sorties : le réglage effectif et sa provenance, le réglage du plugin même quand celui du dépôt
 * l'emporte (l'écran le montre grisé), et les fichiers candidats des dossiers de sortie lus sur la base.
 */
export type SortiesDuDepot = {
  provenance: ProvenanceDesSorties;
  reglagePlugin: ReglageDuPlugin;
  /** Les sorties qui s'écrivent ; vide : aucun fichier de sortie. */
  reglages: ReglageDeSortie[];
  /** Les champs du réglage du plugin que la validation refuse ; vide quand il est valide ou éteint. Le réglage ne s'écrit pas alors. */
  champsInvalides: string[];
  existants: FichierExistant[];
};

/**
 * Le réglage effectif d'un dépôt. Une clé `sorties` non vide du `ucm.config.json` l'emporte et ses sorties s'écrivent telles quelles ;
 * une liste vide ne déclare aucune sortie et laisse la main au plugin. Sans clé, le réglage du plugin tient quand son interrupteur est
 * allumé et que le kit l'accepterait dans un `ucm.config.json` (même validation, avec le chemin de `tokens.json` du dépôt).
 */
export function reglageEffectif(
  declare: readonly ReglageDeSortie[] | undefined,
  plugin: ReglageDuPlugin,
  cheminDesTokens: string,
): Pick<SortiesDuDepot, 'provenance' | 'reglages' | 'champsInvalides'> {
  if (declare && declare.length > 0) return { provenance: 'depot', reglages: [...declare], champsInvalides: [] };
  if (!plugin.actif) return { provenance: 'plugin', reglages: [], champsInvalides: [] };
  const champsInvalides = champsInvalidesDuReglage(plugin, cheminDesTokens);
  return { provenance: 'plugin', reglages: champsInvalides.length === 0 ? [enSortie(plugin)] : [], champsInvalides };
}

/**
 * Un fichier du dossier d'une sortie que la lecture du dépôt relit : tout `.ts` ou `.json`, hors le fichier de tokens du dépôt. Le kit
 * nomme un fichier d'après le `$type` qu'il rencontre, sans liste fermée : une liste de noms ici manquerait un type, et son fichier
 * passerait pour nouveau à chaque publication. Le retrait reste borné par la marque d'UCM (`etatsDesSorties`).
 */
export function estCandidat(chemin: string, cheminDesTokens: string): boolean {
  return (chemin.endsWith('.ts') || chemin.endsWith('.json')) && chemin !== cheminDesTokens;
}

let enteteLu: string | null = null;

/**
 * La première ligne que le kit écrit dans un fichier TypeScript de sortie, lue sur un fichier que `fichiersDeSortie` produit : l'en-tête
 * reste celui du kit. C'est la marque d'UCM sur un fichier `.ts`.
 */
export function enteteDesFichiersTs(): string {
  if (enteteLu === null) {
    const resultat = fichiersDeSortie({ a: { $type: 'string', $value: 'a' } }, { format: 'typescript', decoupage: 'fichier-unique', resolution: 'valeurs', dossier: 'd' });
    if (!('fichiers' in resultat)) throw new Error('Le kit ne produit pas le fichier de sortie qui donne l’en-tête.');
    enteteLu = resultat.fichiers[0].contenu.split('\n')[0];
  }
  return enteteLu;
}

export type EtatDeSortie = 'nouveau' | 'modifie' | 'inchange' | 'retrait';

/** L'état d'un fichier de sortie. `contenu` : ce qui s'écrit (`null` pour un retrait) ; `version` : la version lue sur la base (`null` pour un fichier nouveau). */
export type FichierDeSortieEtat = {
  chemin: string;
  etat: EtatDeSortie;
  /** Max(lignes ajoutées, lignes retirées), comptées en multiensemble ; 0 pour un fichier inchangé. */
  changements: number;
  contenu: string | null;
  version: VersionDeFichier | null;
  /** Le nombre de tokens que le fichier écrit, rendu par le kit ; 0 pour un retrait. */
  nombre: number;
  /** Le `$type` du fichier en découpage `type`, rendu par le kit ; `null` pour un fichier unique et pour un retrait. */
  type: string | null;
};

function lignesDe(texte: string): string[] {
  if (texte === '') return [];
  const lignes = texte.split('\n');
  if (lignes[lignes.length - 1] === '') lignes.pop();
  return lignes.map((ligne) => ligne.replace(/\r$/, ''));
}

/** Les lignes d'écart entre deux contenus : le plus grand du nombre de lignes ajoutées et du nombre de lignes retirées, l'ordre des lignes ne comptant pas. */
export function ecartDeLignes(avant: string, apres: string): number {
  const restantes = new Map<string, number>();
  for (const ligne of lignesDe(avant)) restantes.set(ligne, (restantes.get(ligne) ?? 0) + 1);
  let ajoutees = 0;
  for (const ligne of lignesDe(apres)) {
    const reste = restantes.get(ligne) ?? 0;
    if (reste > 0) restantes.set(ligne, reste - 1);
    else ajoutees += 1;
  }
  let retirees = 0;
  for (const reste of restantes.values()) retirees += reste;
  return Math.max(ajoutees, retirees);
}

/** Un fichier candidat que la sortie ne produit plus ne se retire que s'il porte la marque d'UCM : l'en-tête pour un `.ts`, la liste des fichiers sortis à la dernière publication pour un `.json`. */
function portelaMarque({ chemin, contenu }: FichierExistant, sortis: readonly string[] | undefined): boolean {
  if (chemin.endsWith('.ts')) return lignesDe(contenu)[0] === enteteDesFichiersTs();
  return chemin.endsWith('.json') && (sortis ?? []).includes(chemin);
}

/** L'état de chaque fichier produit, puis de chaque fichier candidat que la sortie ne produit plus et qui porte la marque d'UCM (`retrait`). */
export function etatsDesSorties(
  produits: readonly FichierDeSortie[],
  existants: readonly FichierExistant[],
  sortis: readonly string[] | undefined,
): FichierDeSortieEtat[] {
  const parChemin = new Map(existants.map((fichier) => [fichier.chemin, fichier]));
  const fichiers = produits.map((produit): FichierDeSortieEtat => {
    const existant = parChemin.get(produit.chemin);
    const compte = { nombre: produit.nombre, type: produit.type ?? null };
    if (!existant) return { chemin: produit.chemin, etat: 'nouveau', changements: ecartDeLignes('', produit.contenu), contenu: produit.contenu, version: null, ...compte };
    if (existant.contenu === produit.contenu) return { chemin: produit.chemin, etat: 'inchange', changements: 0, contenu: produit.contenu, version: existant.version, ...compte };
    // Deux contenus qui ne diffèrent que par la fin de ligne comptent une ligne : le fichier change.
    return { chemin: produit.chemin, etat: 'modifie', changements: Math.max(1, ecartDeLignes(existant.contenu, produit.contenu)), contenu: produit.contenu, version: existant.version, ...compte };
  });
  const produitsParChemin = new Set(produits.map(({ chemin }) => chemin));
  const retraits = existants
    .filter((existant) => !produitsParChemin.has(existant.chemin) && portelaMarque(existant, sortis))
    .sort((a, b) => (a.chemin < b.chemin ? -1 : 1))
    .map((existant): FichierDeSortieEtat => ({ chemin: existant.chemin, etat: 'retrait', changements: ecartDeLignes(existant.contenu, ''), contenu: null, version: existant.version, nombre: 0, type: null }));
  return [...fichiers, ...retraits];
}

/**
 * Les fichiers de sortie du `tokens.json` construit, avec leur état, ou les refus du kit. Chaque sortie réglée passe par `fichiersDeSortie` ;
 * les refus ne dépendent que du document, donc une sortie qui échoue les donne tous et deux sorties n'en doublent aucun.
 */
export function calculerLesSorties(
  contenu: string,
  sorties: Pick<SortiesDuDepot, 'reglages' | 'existants'>,
  sortis: readonly string[] | undefined,
): { fichiers: FichierDeSortieEtat[] } | { refus: RefusDeSortie[] } {
  if (sorties.reglages.length === 0) return { fichiers: [] };
  const document: unknown = JSON.parse(contenu);
  const produits: FichierDeSortie[] = [];
  const refus = new Map<string, RefusDeSortie>();
  for (const reglage of sorties.reglages) {
    const resultat = fichiersDeSortie(document, reglage);
    if ('refus' in resultat) for (const un of resultat.refus) refus.set(`${un.chemin}\0${un.raison}`, un);
    else produits.push(...resultat.fichiers);
  }
  return refus.size > 0 ? { refus: [...refus.values()] } : { fichiers: etatsDesSorties(produits, sorties.existants, sortis) };
}

/** Un fichier de sortie tel que l'écran le montre : son chemin, son état, son compte de lignes et ce qu'il contient, sans le contenu. */
export type FichierDeSortieAffiche = Pick<FichierDeSortieEtat, 'chemin' | 'etat' | 'changements' | 'nombre' | 'type'>;

/** Ce que le contenu construit dit des sorties à l'écran : le réglage effectif, celui du plugin, le fichier de tokens et les fichiers avec leur état. */
export type SortiesDuContenu = {
  provenance: ProvenanceDesSorties;
  reglagePlugin: ReglageDuPlugin;
  reglages: ReglageDeSortie[];
  /** Le fichier de tokens du dépôt et son nombre de tokens ; 0 sans fichier de sortie, où l'écran ne le montre pas. */
  tokens: { chemin: string; nombre: number };
  /** Les fichiers qu'une publication écrirait ou retirerait, plus les inchangés ; vide quand le kit refuse un token (la publication laisse alors les fichiers du dépôt tels quels). */
  fichiers: FichierDeSortieAffiche[];
};

/** La liste des fichiers de sortie de la publication précédente que `EnvoiRange.sortis` garde : tous les chemins que la sortie produit. */
export function cheminsProduits(fichiers: readonly FichierDeSortieEtat[]): string[] {
  return fichiers.filter(({ etat }) => etat !== 'retrait').map(({ chemin }) => chemin);
}

const MAX_D_ELEMENTS = 20;

/** La collection que le chemin d'un token désigne : le plus long préfixe de collection qui le commence, ou `null` (style, library, aucun préfixe). */
function collectionDuChemin(chemin: string, collections: ReleveDesCollections['collections']): string | null {
  let trouvee: ReleveDesCollections['collections'][number] | null = null;
  for (const collection of collections) {
    const { prefixe } = collection;
    if (prefixe === '' || !(chemin === prefixe || chemin.startsWith(`${prefixe}.`))) continue;
    if (!trouvee || prefixe.length > trouvee.prefixe.length) trouvee = collection;
  }
  return trouvee ? trouvee.nom : null;
}

/** Pourquoi le kit refuse un token : « à corriger » dans Figma (`reference-nulle`, `cycle`), ou « limite » des fichiers, qu'aucun geste dans Figma ne lève. */
type SorteDeRefus = 'a-corriger' | 'limite';

function sorteDuRefus({ raison }: RefusDeSortie): SorteDeRefus {
  return raison === 'reference-nulle' || raison === 'cycle' ? 'a-corriger' : 'limite';
}

/**
 * Un constat à vérifier par couple (collection, sorte de refus) : les tokens refusés d'une collection, un point pour les refus sans
 * collection. Sans `severite`, donc orange à l'écran et sans effet sur Publier. `collections` ne se lit que s'il y a un refus.
 */
function pointsDeRefus(refus: readonly RefusDeSortie[], collections: () => ReleveDesCollections['collections']): PointACorriger[] {
  const releve = collections();
  const groupes = new Map<string, { nom: string | null; sorte: SorteDeRefus; liste: RefusDeSortie[] }>();
  for (const un of refus) {
    const nom = collectionDuChemin(un.chemin, releve);
    const sorte = sorteDuRefus(un);
    const cle = JSON.stringify([nom, sorte]);
    const groupe = groupes.get(cle) ?? { nom, sorte, liste: [] };
    groupe.liste.push(un);
    groupes.set(cle, groupe);
  }
  return [...groupes.values()].map(({ nom, sorte, liste }) => {
    const details = liste.map(({ detail }) => detail);
    const omis = details.length - MAX_D_ELEMENTS;
    return {
      famille: 'fichier',
      titre: TEXTES.sorties.refus(liste.length, nom),
      elements: omis > 0 ? [...details.slice(0, MAX_D_ELEMENTS), TEXTES.sorties.refusSuivants(omis)] : details,
      impact: TEXTES.sorties.refusImpact,
      action: sorte === 'a-corriger' ? TEXTES.sorties.refusAction : TEXTES.sorties.refusLimiteAction,
    };
  });
}

function pointDuReglage(champs: readonly string[]): PointACorriger {
  return {
    severite: 'danger',
    famille: 'fichier',
    titre: TEXTES.sorties.reglageRefuse,
    elements: [...champs],
    impact: TEXTES.sorties.reglageRefuseImpact,
    action: TEXTES.sorties.reglageRefuseAction,
  };
}

/** `points` : le réglage refusé, bloquant. `refus` : les tokens que le kit refuse, des constats à vérifier sans `severite`. */
export type SortiesCalculees = { fichiers: FichierDeSortieEtat[]; points: PointACorriger[]; refus: PointACorriger[] };

/**
 * Le calcul que `construireLeContenu` et `verifierLExport` partagent : les fichiers de sortie du contenu avec leur état, le point
 * bloquant d'un réglage du plugin refusé, et les constats à vérifier des tokens que le kit refuse (un par collection et sorte de refus).
 * `null` sans sorties lues sur le dépôt.
 */
export function sortiesDuContenu(
  contenu: string,
  sorties: SortiesDuDepot | undefined,
  sortis: readonly string[] | undefined,
  collections: () => ReleveDesCollections['collections'],
): SortiesCalculees | null {
  if (!sorties) return null;
  const points = sorties.champsInvalides.length > 0 ? [pointDuReglage(sorties.champsInvalides)] : [];
  const calcul = calculerLesSorties(contenu, sorties, sortis);
  if ('refus' in calcul) return { fichiers: [], points, refus: pointsDeRefus(calcul.refus, collections) };
  return { fichiers: calcul.fichiers, points, refus: [] };
}

/** Le nombre de tokens de `tokens.json` : les feuilles que l'index du kit rend. */
function totalDesTokens(contenu: string): number {
  return indexerTokensDtcg(JSON.parse(contenu)).size;
}

/**
 * Le résumé que l'écran reçoit : le réglage effectif, le fichier de tokens et ses fichiers sans leur contenu. `contenu` est le `tokens.json`
 * construit, dont on compte les tokens ; `cheminDesTokens`, son chemin dans le dépôt.
 */
export function sortiesAffichees(sorties: SortiesDuDepot, fichiers: readonly FichierDeSortieEtat[], contenu: string, cheminDesTokens: string): SortiesDuContenu {
  return {
    provenance: sorties.provenance,
    reglagePlugin: sorties.reglagePlugin,
    reglages: sorties.reglages,
    tokens: { chemin: cheminDesTokens, nombre: fichiers.length > 0 ? totalDesTokens(contenu) : 0 },
    fichiers: fichiers.map(({ chemin, etat, changements, nombre, type }) => ({ chemin, etat, changements, nombre, type })),
  };
}
