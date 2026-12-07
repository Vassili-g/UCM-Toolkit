/**
 * Commande « Export composant » : transforme le Component ou Component Set sélectionné
 * en contrat de composant (fichier `<Nom>.contract.json` téléchargé).
 *
 * Le moteur lit la sélection, ses propriétés, ses variantes, sa structure et ses règles avant publication.
 */
import { creerInventairesDeLaDemande, type InventairesDeLaDemande } from '../analyse/inventaires';
import { calculerLAnalyse, ComponentExportError } from '../analyse/resultat';
import type { ResultatInterne } from '../analyse/resultat';
export { ComponentExportError } from '../analyse/resultat';
import type { EtapePrevue } from './mesure';
import { AnalyseAnnulee, dansUnePorteeDAnalyse, verifierLAnnulation } from './porteeDAnalyse';
import type { ContexteCooperatif, JetonDAnnulation, OptionsDeCooperation } from './porteeDAnalyse';
import { assemblerEn15 } from './assemblageDesPieces';
import { buildMeta, publierLeContrat } from './publication';
export { mergeIconRules } from './mergeIconRules';
export { mergePropDescriptions } from './mergePropDescriptions';
import type { Annonce } from '../annonce';
import type { ReleveDesImbriques } from './imbriques';
import type { PointACorriger } from './localisation';
import { codeIdentifier } from '@ucm-kit/core/format';
import type { Contract } from '@ucm-kit/core/format';
import { componentOwner } from './composedComponents';
import { refusDIdentifiantsConfondus, refusDePieceSeule } from './refusDePublication';

/** Ce que la commande renvoie à l'UI : le fichier à télécharger + un bilan. */
export type ComponentExport = {
  filename: string;
  content: string;
  warningCount: number;
  /**
   * Seul canal des données manquantes qui demandent un geste dans Figma. Les
   * transformations complètes restent silencieuses et documentées par le format.
   */
  warnings: string[];
  /**
   * Nodes du sujet dans l'ordre d'émission, indexés par la phrase qui sert aussi
   * au dédoublonnage. Cette aide d'interface n'entre jamais dans le contrat ;
   * son absence peut être voulue.
   */
  localisations: ReadonlyMap<string, readonly string[]>;
  /**
   * Parties du message indexées par sa phrase. L'UI les met en page ; le contrat
   * et la pull request publient la phrase dérivée par `phraseDe`.
   */
  parties: ReadonlyMap<string, PointACorriger>;
  /**
   * Justification explicite des messages sans node, utilisée par la loi de couverture.
   */
  localisationsDeclarees: ReadonlyMap<string, string>;
  /** Les imbriqués sans règles : la création des règles en tire son modèle et ses points. */
  imbriques: ReleveDesImbriques;
};

/**
 * Comment une analyse publiée a fini. `annulee` : le jeton s'est levé, rien n'est produit. `interne` porte le résultat que l'export
 * a publié ; aucun consommateur ne le lit encore. Une analyse que le budget de layers a arrêtée ne se publie pas
 * (`PublicationPartielleRefusee`) : elle se lit avec `publier: false`.
 */
export type ResultatDAnalyse =
  | { etat: 'complete'; export: ComponentExport; interne?: ResultatInterne }
  | { etat: 'annulee' };

/**
 * La publication refuse une analyse partielle : un renvoi de pièce citerait une variante que le budget n'a pas lue, et le contrat
 * 15.0 assemblé serait refusé par le kit. Précondition de `exporterLeComposant`, que `assemblerEn15` suppose.
 */
export class PublicationPartielleRefusee extends Error {
  constructor(lus: number, nonLus: number | 'inconnu') {
    super(`Une analyse partielle ne se publie pas (${lus} layers lus, ${nonLus} non lus) : la lire avec publier: false, ou sans budget.`);
    this.name = 'PublicationPartielleRefusee';
  }
}

/**
 * Comment une analyse sans publication a fini : `calculee` rend le résultat
 * interne, sans fichier ni échantillons ; `annulee` comme pour `ResultatDAnalyse`.
 * `contrat` n'existe que si l'appelant l'a demandé (`OptionsDAnalyse.contrat`) : le contrat 15.0 que l'Exporter publierait, `null`
 * quand il n'en publierait aucun.
 */
export type ResultatSansPublication =
  | { etat: 'calculee'; interne: ResultatInterne; contrat?: Contract | null }
  | { etat: 'annulee' };

/** Les options de `analyserLeComposant`. Sans `budgetDeLayers` : tout se lit. Sans `jeton` : jamais annulée. */
export type OptionsDAnalyse = OptionsDeCooperation & {
  /** Le contexte d'une analyse plus large (Architect) ; il remplace celui que la portée créerait. */
  cooperation?: ContexteCooperatif;
  composant?: ComponentNode | ComponentSetNode;
  page?: PageNode;
  /** Le nombre de layers de variants à ne pas dépasser, `BUDGET_DE_LAYERS_PAR_DEFAUT` pour la borne commune. */
  budgetDeLayers?: number;
  jeton?: JetonDAnnulation;
  /** Les inventaires de la demande d'Architect : le scan des règles et la liste des variables locales s'y lisent une fois pour tous ses lecteurs. Sans eux, le moteur lit seul. */
  inventaires?: InventairesDeLaDemande;
  /**
   * Faux : l'analyse s'arrête après `calculerLAnalyse` et rend `ResultatSansPublication`, sans
   * annoncer ni tracer les étapes de `ETAPES_DE_PUBLICATION`. Vrai par défaut.
   */
  publier?: boolean;
  /**
   * Avec `publier: false`, assemble aussi le contrat 15.0 par `assemblerEn15`, sur le même résultat interne et dans la même portée :
   * Architect s'en sert pour le sceau (P34). Le contrat est `null` pour une analyse partielle, une pièce interne analysée seule
   * (son hôte la décrit dans `pieces`), deux noms qui donnent le même identifiant de code (l'Exporter refuserait) et un assemblage
   * qui lève : l'analyse ne s'arrête pas pour cela.
   */
  contrat?: boolean;
};

/** Message bloquant, formulé comme une action Figma plutôt que comme un concept mathématique. */
/**
 * Vérifie que la sélection est bien un composant exportable, sinon erreur claire.
 *
 * Exporté parce que la création des règles vise le même composant que l'export,
 * et qu'une seconde lecture de la sélection se désaccorderait de celle-ci le
 * jour où l'une des deux changerait.
 */
export function getSelectedComponent(): ComponentNode | ComponentSetNode {
  const selection = figma.currentPage.selection;
  if (selection.length !== 1) {
    throw new ComponentExportError('Sélectionnez un seul composant principal ou ensemble de variantes dans Figma.');
  }

  const node = selection[0];
  if (node.type !== 'COMPONENT_SET' && node.type !== 'COMPONENT') {
    throw new ComponentExportError(
      'La sélection n’est pas un composant principal ni un ensemble de variantes. Sélectionnez le composant principal à exporter.',
    );
  }

  return node;
}

export { componentContractFilename } from './publication';

/**
 * Les étapes de l'analyse d'un composant, dans leur ordre, et leur part
 * supposée du temps total. La barre de chargement avance d'après ces poids ;
 * la trace de mesure (`mesure.ts`) relève les durées réelles, qui servent à
 * les corriger. Les poids viennent de la trace d'un set de 140 variants, en
 * pour cent. Une étape mesurée sous 1 % pèse 1. `regles` pèse sa durée
 * habituelle, 0,1 s ; une lecture de 6,5 s a été mesurée une fois, sans cause
 * connue. Les étapes `structure.*` s'ouvrent dans `extractStructure`.
 */
export const ETAPES_DE_L_ANALYSE: readonly EtapePrevue[] = [
  { nom: 'regles', poids: 1 },
  { nom: 'variants', poids: 1 },
  { nom: 'index', poids: 3 },
  { nom: 'composition', poids: 1 },
  { nom: 'variables', poids: 1 },
  { nom: 'structure.couleurs', poids: 4 },
  { nom: 'structure.election', poids: 4 },
  { nom: 'structure.icones', poids: 1 },
  { nom: 'structure.reference', poids: 1 },
  { nom: 'structure.vues', poids: 46 },
  { nom: 'structure.effets', poids: 1 },
  { nom: 'structure.typographie', poids: 6, compte: false },
  { nom: 'structure.typographie-exacte', poids: 12 },
  { nom: 'echantillons', poids: 12 },
  { nom: 'compaction', poids: 1 },
  { nom: 'serialisation', poids: 1 },
];

/** Les étapes que `publierLeContrat` ouvre ; une analyse sans publication ne les traverse pas. */
export const ETAPES_DE_PUBLICATION: readonly string[] = ['echantillons', 'compaction', 'serialisation'];

/** Les étapes d'une analyse sans publication : la barre y atteint 100 % à la fin de `structure.typographie-exacte`. */
export const ETAPES_SANS_PUBLICATION: readonly EtapePrevue[] =
  ETAPES_DE_L_ANALYSE.filter((prevue) => !ETAPES_DE_PUBLICATION.includes(prevue.nom));

/**
 * Point d'entrée de la commande : crée le contrat du composant sélectionné.
 *
 * `annoncer` nomme les étapes traversées, il n'en décide aucune. Quand le
 * composant porte des instances, cet export résout leurs maîtres et charge la
 * page de chacun, une fois par session et par page tant qu'elle ne change pas.
 * Les étapes que la trace de mesure relève (`etape`) sont celles de
 * `ETAPES_DE_L_ANALYSE`, et `code.ts` ouvre et ferme cette trace.
 *
 * `options.respirer` rend la main au sandbox dans les boucles longues, une
 * fois le budget de calcul écoulé ; `code.ts` y lit l'annulation.
 * La création transmet `composant` et `page` capturés avant ses attentes.
 * À défaut, l'export capture la sélection et la page courantes à l'appel.
 */
export async function handleExportComponent(
  annoncer: Annonce = () => {},
  options: Omit<OptionsDAnalyse, 'budgetDeLayers' | 'jeton' | 'publier'> = {},
): Promise<ComponentExport> {
  const resultat = await analyserLeComposant(annoncer, options);
  if (resultat.etat === 'annulee') throw new Error('analyse annulée sans jeton');
  return resultat.export;
}

/** Porte de l'Exporter ; l'analyse et la création des règles acceptent aussi les pièces. */
export async function exporterLeContratSelectionne(
  annoncer: Annonce = () => {},
  options: Omit<OptionsDAnalyse, 'budgetDeLayers' | 'jeton' | 'publier'> = {},
): Promise<ComponentExport> {
  const composant = options.composant ?? getSelectedComponent();
  // Une variante porte « Size=Large », le jeu porte le nom que le préfixe réservé marque.
  const refus = refusDePieceSeule(composant.name) ?? refusDePieceSeule(componentOwner(composant as ComponentNode)?.name ?? composant.name);
  if (refus) throw new ComponentExportError(refus);
  return handleExportComponent(annoncer, { ...options, composant });
}

/**
 * Comme `handleExportComponent`, avec un budget de layers et un jeton
 * d'annulation, et un résultat qui dit comment l'analyse a fini. Le jeton levé
 * rend `annulee`, sans exception ni point à corriger ; il se lit après chaque
 * étape annoncée, entre deux variants du budget et aux points de respiration.
 */
export async function analyserLeComposant(
  annoncer?: Annonce,
  options?: OptionsDAnalyse & { publier?: true },
): Promise<ResultatDAnalyse>;
export async function analyserLeComposant(
  annoncer: Annonce,
  options: OptionsDAnalyse & { publier: false },
): Promise<ResultatSansPublication>;
export async function analyserLeComposant(
  annoncer: Annonce,
  options: OptionsDAnalyse,
): Promise<ResultatDAnalyse | ResultatSansPublication>;
export async function analyserLeComposant(
  annoncer: Annonce = () => {},
  options: OptionsDAnalyse = {},
): Promise<ResultatDAnalyse | ResultatSansPublication> {
  const composant = options.composant ?? getSelectedComponent();
  refusDuComposantSupprime(composant);
  const page = options.page ?? figma.currentPage;
  const inventaires = options.inventaires ?? creerInventairesDeLaDemande();
  try {
    return await dansUnePorteeDAnalyse({ ...options, inventaires }, () => exporterLeComposant(
      annoncer, composant, page, options.budgetDeLayers, options.jeton, inventaires, options.publier !== false, options.contrat === true,
    ));
  } catch (erreur) {
    refusDuComposantSupprime(composant);
    if (erreur instanceof AnalyseAnnulee) return { etat: 'annulee' };
    throw erreur;
  }
}

function refusDuComposantSupprime(composant: ComponentNode | ComponentSetNode): void {
  let supprime: boolean;
  try {
    supprime = composant.removed;
  } catch {
    supprime = true;
  }
  if (supprime) throw new ComponentExportError(
    "Le composant a été supprimé du fichier. Sélectionnez le composant à exporter, puis relancez l'analyse.",
  );
}

async function exporterLeComposant(
  annoncer: Annonce,
  componentSet: ComponentNode | ComponentSetNode,
  page: PageNode,
  budgetDeLayers?: number,
  jeton?: JetonDAnnulation,
  inventaires?: InventairesDeLaDemande,
  publier = true,
  avecLeContrat = false,
): Promise<ResultatDAnalyse | ResultatSansPublication> {
  const verifier = () => verifierLAnnulation(jeton);
  const interne = await calculerLAnalyse(annoncer, componentSet, page, budgetDeLayers, jeton, inventaires);
  if (!publier) {
    verifier();
    if (!avecLeContrat) return { etat: 'calculee', interne };
    return { etat: 'calculee', interne, contrat: await contratPubliable(interne, annoncer, verifier) };
  }
  if (interne.couverture.etat === 'partielle') throw new PublicationPartielleRefusee(interne.couverture.lus, interne.couverture.nonLus);
  verifierLesIdentifiants(interne);
  const sortie = await publierLeContrat(interne, annoncer, verifier);
  return { etat: 'complete', export: sortie, interne };
}

/** Refuse deux noms de l'hôte et de ses pièces qui donnent le même identifiant de code : le fichier du contrat les confondrait. */
function verifierLesIdentifiants(interne: ResultatInterne): void {
  const noms = new Map<string, string>();
  for (const resultat of [interne, ...interne.pourLaPublication.pieces.values()]) {
    const nom = resultat.pourLaPublication.componentSet.name;
    const identifiant = codeIdentifier(nom);
    const precedent = noms.get(identifiant);
    if (precedent !== undefined) throw new ComponentExportError(refusDIdentifiantsConfondus(precedent, nom, identifiant));
    noms.set(identifiant, nom);
  }
}

/**
 * Le contrat 15.0 que `publierLeContrat` publierait pour cette analyse, sans le sérialiser, ou `null` quand l'Exporter n'en publierait
 * aucun (voir `OptionsDAnalyse.contrat`). Une annulation lève `AnalyseAnnulee`, comme dans la publication.
 */
async function contratPubliable(interne: ResultatInterne, annoncer: Annonce, verifier: () => void): Promise<Contract | null> {
  const { componentSet } = interne.pourLaPublication;
  if (interne.couverture.etat === 'partielle') return null;
  if (refusDePieceSeule(componentSet.name) ?? refusDePieceSeule(componentOwner(componentSet as ComponentNode)?.name ?? componentSet.name)) return null;
  try {
    verifierLesIdentifiants(interne);
    return await assemblerEn15(interne, buildMeta(componentSet), { annoncer, verifier });
  } catch (erreur) {
    if (erreur instanceof AnalyseAnnulee) throw erreur;
    return null;
  }
}

export default handleExportComponent;
