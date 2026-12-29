/**
 * Le parcours de Figma qui construit la projection du composant, dont le kit calcule l'empreinte (`empreinteDuComposant`).
 * Architect, qui pose le sceau, et l'Exporter, qui le juge, l'appellent : ils rendent la même projection du même fichier.
 *
 * Le parcours part du component set ou du composant autonome. Il couvre chaque variante et chaque calque, masqués compris, et lit
 * exactement les champs que `@ucm-kit/core/protocoles` liste. Un calque se désigne par son rang et son nom, jamais par `node.id`.
 * Une instance se lit par la clé de son composant principal, ses propriétés et ses overrides directs ; son contenu non surchargé
 * n'est pas parcouru. Une instance d'une pièce interne (nom commençant par un point ou un tiret bas) ajoute le corps de la pièce
 * à `pieces` : une retouche de la pièce change l'empreinte de l'hôte.
 *
 * Les lecteurs de `acquisition.ts` lisent les scalaires, la mise en page, les peintures et les segments de texte. Les champs objet
 * (effets, grilles, tracés, modes explicites, contraintes, liaisons, propriétés de composant, overrides) n'ont pas de lecteur
 * d'Architect : `lectureNative` les lit, et `versUneValeur` les copie.
 *
 * Le parcours ne lit ni données de plugin, ni `description`, ni `documentationLinks`, ni position de page (`absoluteTransform`,
 * `absoluteBoundingBox`, `absoluteRenderBounds`), ni `resolvedVariableModes`. La marque visible du sceau, un calque posé à côté du
 * jeu, n'est donc pas sous la racine du parcours.
 */
import {
  CHAMPS_DE_MISE_EN_PAGE_HACHES, CHAMPS_DE_POSITION, CHAMPS_DE_SEGMENT_HACHES, CHAMPS_DE_TAILLE, CHAMPS_OBJETS_DE_TOUT_CALQUE, CHAMPS_SCALAIRES_DE_TOUT_CALQUE,
  champsDeLaFamille, familleDeCalque,
  type CalqueProjete, type ChampIllisible, type CorpsDeComposant, type DefinitionDeProprieteProjetee, type InstanceProjetee, type JeuProjete,
  type LiaisonsProjetees, type PeintureProjetee, type PeinturesProjetees, type ProjectionDuComposant, type ProprieteDInstanceProjetee,
  type SegmentProjete, type SurchargeProjetee, type ValeurPure,
} from '@ucm-kit/core/protocoles';
import {
  copierLaMiseEnPage, copierLesPeintures, distribueSesEnfants, lectureNative, lireLesPeinturesParEtapes, lireLesSegmentsCooperatif, lireUnChamp, type Cession,
} from '../composant/analyse/acquisition';
import type { ChampDeSegment, EtatEcrit, PeintureLue } from '../composant/analyse/faits';
import { estUnePieceInterne } from '../composant/contract/imbriques';
import { creerContexteCooperatif } from '../composant/contract/porteeDAnalyse';

/** Le budget de la projection, puis une pause au tour suivant de la boucle du sandbox. Un jeton levé arrête le parcours au calque suivant. */
export const creerCessionDeLaProjection = (budgetDeCalculMs?: number, jeton?: { readonly leve: boolean }): Cession => creerContexteCooperatif({
  respirer: () => new Promise((resolve) => setTimeout(resolve, 0)), budgetDeCalculMs, jeton,
});

type Brut = Record<string, unknown>;

/** Ce que le parcours demande à `figma` : le réglage qu'il pose et restaure, et la lecture d'un nœud par son identifiant. */
export interface PortDeLaProjection {
  skipInvisibleInstanceChildren: boolean;
  getNodeByIdAsync?(id: string): Promise<object | null>;
}

interface Contexte {
  readonly figma: PortDeLaProjection;
  readonly cession: Cession;
  readonly pieces: Record<string, CorpsDeComposant>;
  readonly clesParId: Map<string, ValeurPure>;
}

const MIXTE: ChampIllisible = { mixte: true };
const ILLISIBLE: ChampIllisible = { illisible: true };

/** Les champs des segments que le parcours demande à Figma : ceux du kit, plus les peintures et les liaisons. */
const CHAMPS_DE_SEGMENT_LUS: readonly ChampDeSegment[] = [...CHAMPS_DE_SEGMENT_HACHES, 'fills', 'boundVariables'];

const estUnObjet = (valeur: unknown): valeur is Brut => typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);

function lire(noeud: object, champ: string): { lu: unknown } | ChampIllisible {
  try {
    return { lu: lectureNative(noeud, champ) };
  } catch {
    return ILLISIBLE;
  }
}

/** La valeur d'un état de lecture de scalaire : `undefined` quand le type de nœud n'expose pas le champ. */
function valeurDeLEtat<V>(etat: EtatEcrit<V>): V | ChampIllisible | undefined {
  if (etat.etat === 'acquis') return etat.valeur;
  if (etat.etat === 'mixte') return MIXTE;
  return etat.raison === 'absent' ? undefined : ILLISIBLE;
}

/** Copie une valeur lue en valeur pure : `figma.mixed` devient l'état `mixte`, une liaison `boundVariables` devient `variables`. */
function versUneValeur(valeur: unknown, profondeur = 0): ValeurPure | undefined {
  if (valeur === undefined || typeof valeur === 'function') return undefined;
  if (typeof valeur === 'symbol') return MIXTE;
  if (valeur === null || typeof valeur === 'string' || typeof valeur === 'number' || typeof valeur === 'boolean') return valeur;
  if (profondeur > 20) return ILLISIBLE;
  if (Array.isArray(valeur)) return valeur.map((element) => versUneValeur(element, profondeur + 1) ?? null);
  if (!estUnObjet(valeur)) return undefined;
  const copie: Record<string, ValeurPure> = {};
  for (const [cle, contenu] of Object.entries(valeur)) {
    if (cle === 'boundVariables') {
      const liaisons = liaisonsDe(contenu);
      if (liaisons) copie.variables = liaisons as unknown as ValeurPure;
      continue;
    }
    const copiee = versUneValeur(contenu, profondeur + 1);
    if (copiee !== undefined) copie[cle] = copiee;
  }
  return copie;
}

const idDUnAlias = (alias: unknown): string | undefined =>
  estUnObjet(alias) && alias.type === 'VARIABLE_ALIAS' && typeof alias.id === 'string' ? alias.id : undefined;

/** Les identifiants des variables d'un `boundVariables` : un alias, une liste d'alias ou, pour `componentProperties`, un alias par propriété. */
function liaisonsDe(brutes: unknown): LiaisonsProjetees | undefined {
  if (!estUnObjet(brutes)) return undefined;
  const liaisons: Record<string, string | string[] | Record<string, string>> = {};
  for (const [champ, contenu] of Object.entries(brutes)) {
    const seul = idDUnAlias(contenu);
    if (seul !== undefined) liaisons[champ] = seul;
    else if (Array.isArray(contenu)) {
      const ids = contenu.map(idDUnAlias).filter((id): id is string => id !== undefined);
      if (ids.length) liaisons[champ] = ids;
    } else if (estUnObjet(contenu)) {
      const parPropriete = Object.fromEntries(Object.entries(contenu).map(([nom, alias]) => [nom, idDUnAlias(alias)]).filter((entree): entree is [string, string] => entree[1] !== undefined));
      if (Object.keys(parPropriete).length) liaisons[champ] = parPropriete;
    }
  }
  return Object.keys(liaisons).length ? liaisons : undefined;
}

/** Les liaisons des seuls champs qu'une surcharge change : la police se surcharge par `fontName`, et sa variable se lie par sa famille ou son style. */
function liaisonsSurchargees(liees: LiaisonsProjetees | undefined, surcharge: (champ: string) => boolean): LiaisonsProjetees | undefined {
  if (!liees) return undefined;
  return Object.fromEntries(Object.entries(liees).filter(([champ]) => surcharge(champ) || ((champ === 'fontFamily' || champ === 'fontStyle') && surcharge('fontName'))));
}

function liaisonsDuNoeud(noeud: object): LiaisonsProjetees | undefined {
  const brut = lire(noeud, 'boundVariables');
  return 'lu' in brut ? liaisonsDe(brut.lu) : undefined;
}

function peintureProjetee(lue: PeintureLue): PeintureProjetee {
  const { boundVariables, gradientStops, reglages, ...reste } = lue;
  return {
    ...reste,
    ...(reglages ? { reglages: versUneValeur(reglages) as Record<string, ValeurPure> } : {}),
    ...(boundVariables?.color ? { variables: { color: boundVariables.color.id } } : {}),
    ...(gradientStops ? {
      gradientStops: gradientStops.map(({ boundVariables: liee, ...arret }) => ({ ...arret, ...(liee?.color ? { variables: { color: liee.color.id } } : {}) })),
    } : {}),
  };
}

function peinturesDeLEtat(etat: EtatEcrit<readonly PeintureLue[]>): PeinturesProjetees | undefined {
  const valeur = valeurDeLEtat(etat);
  return Array.isArray(valeur) ? valeur.map(peintureProjetee) : (valeur as ChampIllisible | undefined);
}

async function peintures(noeud: object, champ: 'fills' | 'strokes', ctx: Contexte): Promise<PeinturesProjetees | undefined> {
  return peinturesDeLEtat(await lireLesPeinturesParEtapes(noeud, champ, ctx.cession));
}

/** Un champ objet que Figma rend tel quel : `undefined` quand le type de nœud ne l'expose pas. */
function champObjet(noeud: object, champ: string): ValeurPure | undefined {
  const brut = lire(noeud, champ);
  return 'lu' in brut ? versUneValeur(brut.lu) : ILLISIBLE;
}

/** Les tracés d'un vecteur : `data` devient `donnees`, le champ que le kit arrondit. */
function trace(valeur: ValeurPure | undefined): ValeurPure | undefined {
  return Array.isArray(valeur)
    ? valeur.map((chemin) => (estUnObjet(chemin) && 'data' in chemin ? Object.fromEntries(Object.entries(chemin).map(([cle, contenu]) => [cle === 'data' ? 'donnees' : cle, contenu])) as ValeurPure : chemin))
    : valeur;
}

/** `x` et `y` comptent hors auto layout ou sous `layoutPositioning` `ABSOLUTE` : Figma recalcule la place d'un enfant d'auto layout. */
function positionSignificative(noeud: object, parent: object | null): boolean {
  if (!parent) return false;
  const mode = valeurDeLEtat(lireUnChamp(parent, 'layoutMode'));
  if (!distribueSesEnfants(mode)) return true;
  return valeurDeLEtat(lireUnChamp(noeud, 'layoutPositioning')) === 'ABSOLUTE';
}

const estUnChampDeTaille = (champ: string): champ is (typeof CHAMPS_DE_TAILLE)[number] => (CHAMPS_DE_TAILLE as readonly string[]).includes(champ);

/** `width` et `height` comptent quand la taille est fixe : un calque `HUG` ou `FILL`, ou un texte en taille automatique, la tient de son contenu. */
function taillesFixes(noeud: object): Record<(typeof CHAMPS_DE_TAILLE)[number], boolean> {
  const suit = (champ: string) => ['HUG', 'FILL'].includes(String(valeurDeLEtat(lireUnChamp(noeud, champ))));
  const redimensionnement = valeurDeLEtat(lireUnChamp(noeud, 'textAutoResize'));
  return {
    width: !suit('layoutSizingHorizontal') && redimensionnement !== 'WIDTH_AND_HEIGHT',
    height: !suit('layoutSizingVertical') && redimensionnement !== 'WIDTH_AND_HEIGHT' && redimensionnement !== 'HEIGHT',
  };
}

function scalaires(noeud: object, champs: readonly string[], dans: Record<string, ValeurPure>): void {
  for (const champ of champs) {
    const valeur = valeurDeLEtat(lireUnChamp(noeud, champ));
    if (valeur !== undefined) dans[champ] = valeur;
  }
}

function lesChamps(noeud: object, famille: ReturnType<typeof familleDeCalque>, parent: object | null, estUneVariante: boolean): Record<string, ValeurPure> {
  const champs: Record<string, ValeurPure> = {};
  const propres = champsDeLaFamille(famille);
  scalaires(noeud, CHAMPS_SCALAIRES_DE_TOUT_CALQUE, champs);
  // Un texte n'a que l'épaisseur de son contour parmi ces champs : elle se lit alors comme un scalaire ordinaire.
  const parLaTable = propres.scalaires.includes('layoutMode');
  const mise = new Set<string>(parLaTable ? CHAMPS_DE_MISE_EN_PAGE_HACHES : []);
  scalaires(noeud, propres.scalaires.filter((champ) => !mise.has(champ)), champs);
  if (parLaTable) {
    const table = copierLaMiseEnPage(noeud, CHAMPS_DE_MISE_EN_PAGE_HACHES);
    for (const champ of CHAMPS_DE_MISE_EN_PAGE_HACHES) {
      const etat = table[champ] as EtatEcrit<unknown> | undefined;
      const valeur = etat ? (valeurDeLEtat(etat) as ValeurPure | undefined) : undefined;
      if (valeur !== undefined) champs[champ] = valeur;
    }
  }
  for (const champ of [...CHAMPS_OBJETS_DE_TOUT_CALQUE, ...propres.objets]) {
    const valeur = champObjet(noeud, champ);
    if (valeur !== undefined) champs[champ] = champ === 'vectorPaths' ? trace(valeur)! : valeur;
  }
  if (!estUneVariante && positionSignificative(noeud, parent)) scalaires(noeud, CHAMPS_DE_POSITION, champs);
  const fixes = taillesFixes(noeud);
  scalaires(noeud, CHAMPS_DE_TAILLE.filter((champ) => fixes[champ]), champs);
  return champs;
}

/** Les plages d'un texte ; `gardes` limite les champs rendus à ceux qu'une surcharge change. */
async function segmentsDuTexte(noeud: object, ctx: Contexte, gardes?: ReadonlySet<string>): Promise<readonly SegmentProjete[] | ChampIllisible | undefined> {
  const etat = await lireLesSegmentsCooperatif(noeud, CHAMPS_DE_SEGMENT_LUS, ctx.cession);
  if (etat.etat === 'refuse') return etat.raison === 'absent' ? undefined : ILLISIBLE;
  return etat.valeur.map((plage): SegmentProjete => {
    const champs: Record<string, ValeurPure> = {};
    for (const champ of CHAMPS_DE_SEGMENT_HACHES) {
      if (gardes && !gardes.has(champ)) continue;
      const valeur = versUneValeur((plage.valeurs as Brut)[champ]);
      if (valeur !== undefined) champs[champ] = valeur;
    }
    const fills = gardes && !gardes.has('fills') ? undefined : peinturesDeLEtat(copierLesPeintures((plage.valeurs as Brut).fills));
    const liees = liaisonsDe((plage.valeurs as Brut).boundVariables);
    const variables = gardes ? liaisonsSurchargees(liees, (champ) => gardes.has(champ)) : liees;
    return { debut: plage.debut, fin: plage.fin, champs, ...(fills ? { fills } : {}), ...(variables ? { variables } : {}) };
  });
}

/** La clé du composant qu'un identifiant désigne (la valeur d'une propriété `INSTANCE_SWAP`), jamais l'identifiant. */
async function cleDuComposant(id: unknown, ctx: Contexte): Promise<ValeurPure> {
  if (typeof id !== 'string') return versUneValeur(id) ?? null;
  const connue = ctx.clesParId.get(id);
  if (connue !== undefined) return connue;
  let cle: ValeurPure = ILLISIBLE;
  try {
    const cible = await ctx.figma.getNodeByIdAsync?.(id);
    const lue = cible ? lectureNative(cible, 'key') : undefined;
    if (typeof lue === 'string') cle = lue;
  } catch { /* la clé reste illisible */ }
  ctx.clesParId.set(id, cle);
  return cle;
}

/** `rang:nom` de chaque calque de l'instance au calque désigné, séparés par `/` ; vide pour l'instance elle-même. */
function cheminDans(instance: object, cible: object): string {
  const idDeLInstance = lectureNative(instance, 'id');
  const segments: string[] = [];
  for (let noeud: object | null = cible; noeud && lectureNative(noeud, 'id') !== idDeLInstance;) {
    const parent: object | null = (lectureNative(noeud, 'parent') as object | null) ?? null;
    if (!parent) return `hors-instance:${segments.join('/')}`;
    const enfants = lectureNative(parent, 'children');
    const rang = Array.isArray(enfants) ? enfants.findIndex((enfant) => lectureNative(enfant, 'id') === lectureNative(noeud!, 'id')) : -1;
    segments.unshift(`${rang}:${String(lectureNative(noeud, 'name'))}`);
    noeud = parent;
  }
  return segments.join('/');
}

async function surcharge(instance: object, id: string, champsSurcharges: readonly string[], rang: number, ctx: Contexte): Promise<SurchargeProjetee> {
  const idDeLInstance = lectureNative(instance, 'id');
  let cible: object | null = null;
  try {
    cible = id === idDeLInstance ? instance : (await ctx.figma.getNodeByIdAsync?.(id)) ?? null;
  } catch { /* la cible reste introuvable */ }
  if (!cible) return { chemin: `introuvable:${rang}`, champs: { illisible: true } };
  const champs: Record<string, ValeurPure> = {};
  let references: Record<string, string> | undefined;
  let fills: PeinturesProjetees | undefined;
  let strokes: PeinturesProjetees | undefined;
  const parent = (lectureNative(cible, 'parent') as object | null) ?? null;
  const fixes = taillesFixes(cible);
  for (const champ of champsSurcharges) {
    if (champ === 'fills') fills = await peintures(cible, 'fills', ctx);
    else if (champ === 'strokes') strokes = await peintures(cible, 'strokes', ctx);
    else if (['boundVariables', 'id', 'pluginData', 'resolvedVariableModes', 'absoluteTransform', 'absoluteBoundingBox', 'absoluteRenderBounds', 'relativeTransform'].includes(champ)) continue;
    else if (champ === 'x' || champ === 'y') { if (positionSignificative(cible, parent)) scalaires(cible, [champ], champs); }
    else if (estUnChampDeTaille(champ)) { if (fixes[champ]) scalaires(cible, [champ], champs); }
    else if (champ === 'componentPropertyReferences') {
      const lue = champObjet(cible, champ);
      if (estUnObjet(lue)) references = Object.fromEntries(Object.entries(lue).filter((entree): entree is [string, string] => typeof entree[1] === 'string'));
    } else {
      const lu = champObjet(cible, champ);
      if (lu !== undefined) champs[champ] = champ === 'vectorPaths' ? trace(lu)! : lu;
    }
  }
  const variables = liaisonsSurchargees(liaisonsDuNoeud(cible), (champ) => champsSurcharges.includes(champ));
  // `figma.mixed` ne dit pas ce que chaque plage porte : une plage retouchée de 12 à 14 px garderait la même empreinte.
  const mixtes = new Set([...Object.entries(champs), ['fills', fills] as const].filter(([, valeur]) => estUnObjet(valeur) && 'mixte' in valeur).map(([champ]) => champ));
  const segments = mixtes.size > 0 && lectureNative(cible, 'type') === 'TEXT' ? await segmentsDuTexte(cible, ctx, mixtes) : undefined;
  return {
    chemin: cheminDans(instance, cible), champs,
    ...(references ? { references } : {}), ...(fills ? { fills } : {}), ...(strokes ? { strokes } : {}),
    ...(variables && Object.keys(variables).length ? { variables } : {}), ...(segments ? { segments } : {}),
  };
}

/** Le composant qui possède un principal : son component set quand il en a un, lui-même sinon. */
function proprietaireDuPrincipal(principal: object): object {
  const parent = lectureNative(principal, 'parent');
  return estUnObjet(parent) && parent.type === 'COMPONENT_SET' ? parent : principal;
}

async function projeterUneInstance(noeud: object, ctx: Contexte): Promise<InstanceProjetee> {
  let principal: object | null = null;
  try {
    principal = (await (noeud as { getMainComponentAsync?(): Promise<object | null> }).getMainComponentAsync?.()) ?? null;
  } catch { /* une instance orpheline n'a pas de principal */ }
  const cle = principal ? lectureNative(principal, 'key') : undefined;

  const proprietes: Record<string, ProprieteDInstanceProjetee> = {};
  const brutes = lire(noeud, 'componentProperties');
  if ('lu' in brutes && estUnObjet(brutes.lu)) {
    for (const [nom, propriete] of Object.entries(brutes.lu)) {
      if (!estUnObjet(propriete)) continue;
      const liaisons = liaisonsDe(propriete.boundVariables);
      proprietes[nom] = {
        type: String(propriete.type),
        value: propriete.type === 'INSTANCE_SWAP' ? await cleDuComposant(propriete.value, ctx) : versUneValeur(propriete.value) ?? null,
        ...(liaisons ? { variables: liaisons } : {}),
      };
    }
  }

  const surcharges: SurchargeProjetee[] = [];
  const listees = lire(noeud, 'overrides');
  if ('lu' in listees && Array.isArray(listees.lu)) {
    for (const [rang, brute] of listees.lu.entries()) {
      if (!estUnObjet(brute) || typeof brute.id !== 'string' || !Array.isArray(brute.overriddenFields)) continue;
      surcharges.push(await surcharge(noeud, brute.id, brute.overriddenFields.filter((champ): champ is string => typeof champ === 'string'), rang, ctx));
      await ctx.cession.cederSiBesoin();
    }
  }

  if (principal) {
    const proprietaire = proprietaireDuPrincipal(principal);
    const cleDuProprietaire = lectureNative(proprietaire, 'key');
    const nom = lectureNative(proprietaire, 'name');
    if (typeof cleDuProprietaire === 'string' && typeof nom === 'string' && estUnePieceInterne(nom) && !Object.prototype.hasOwnProperty.call(ctx.pieces, cleDuProprietaire)) {
      ctx.pieces[cleDuProprietaire] = { variantes: [] };
      ctx.pieces[cleDuProprietaire] = await projeterLeCorps(proprietaire, ctx);
    }
  }
  return { principal: typeof cle === 'string' ? cle : null, proprietes, surcharges };
}

async function projeterUnCalque(noeud: object, parent: object | null, estUneVariante: boolean, ctx: Contexte): Promise<CalqueProjete> {
  await ctx.cession.cederSiBesoin();
  const type = String(lectureNative(noeud, 'type'));
  const famille = familleDeCalque(type);
  const propres = champsDeLaFamille(famille);
  const champs = lesChamps(noeud, famille, parent, estUneVariante);
  if (estUneVariante) {
    const proprietes = champObjet(noeud, 'variantProperties');
    if (proprietes !== undefined) champs.variantProperties = proprietes;
  }
  const lues = lire(noeud, 'componentPropertyReferences');
  const references = 'lu' in lues && estUnObjet(lues.lu)
    ? Object.fromEntries(Object.entries(lues.lu).filter((entree): entree is [string, string] => typeof entree[1] === 'string')) : undefined;
  const variables = liaisonsDuNoeud(noeud);
  const fills = propres.peintures.includes('fills') ? await peintures(noeud, 'fills', ctx) : undefined;
  const strokes = propres.peintures.includes('strokes') ? await peintures(noeud, 'strokes', ctx) : undefined;
  const segments = famille === 'texte' ? await segmentsDuTexte(noeud, ctx) : undefined;
  const calque: CalqueProjete = {
    type, nom: String(lectureNative(noeud, 'name')), champs,
    ...(references && Object.keys(references).length ? { references } : {}),
    ...(variables ? { variables } : {}), ...(fills ? { fills } : {}), ...(strokes ? { strokes } : {}), ...(segments ? { segments } : {}),
  };
  if (famille === 'instance') return { ...calque, instance: await projeterUneInstance(noeud, ctx) };
  const enfants = lire(noeud, 'children');
  if (!('lu' in enfants) || !Array.isArray(enfants.lu)) return calque;
  const projetes: CalqueProjete[] = [];
  for (const enfant of enfants.lu) projetes.push(await projeterUnCalque(enfant, noeud, false, ctx));
  return { ...calque, enfants: projetes };
}

async function definitions(noeud: object, ctx: Contexte): Promise<Record<string, DefinitionDeProprieteProjetee>> {
  const lues = lire(noeud, 'componentPropertyDefinitions');
  const resultat: Record<string, DefinitionDeProprieteProjetee> = {};
  if (!('lu' in lues) || !estUnObjet(lues.lu)) return resultat;
  for (const [nom, definition] of Object.entries(lues.lu)) {
    if (!estUnObjet(definition)) continue;
    const defaut = definition.type === 'INSTANCE_SWAP' ? await cleDuComposant(definition.defaultValue, ctx) : versUneValeur(definition.defaultValue);
    const options = Array.isArray(definition.variantOptions) ? definition.variantOptions.filter((option): option is string => typeof option === 'string') : undefined;
    resultat[nom] = {
      type: String(definition.type),
      ...(defaut !== undefined ? { defaultValue: defaut } : {}), ...(options ? { variantOptions: options } : {}),
    };
  }
  return resultat;
}

async function projeterLeCorps(racine: object, ctx: Contexte): Promise<CorpsDeComposant> {
  const type = lectureNative(racine, 'type');
  const nom = String(lectureNative(racine, 'name'));
  if (type === 'COMPONENT') {
    const jeu: JeuProjete = { nom, proprietes: await definitions(racine, ctx) };
    return { jeu, variantes: [await projeterUnCalque(racine, null, true, ctx)] };
  }
  if (type !== 'COMPONENT_SET') throw new Error(`Un component set ou un composant autonome est attendu, pas ${String(type)}.`);
  const enfants = lectureNative(racine, 'children');
  const variantes: CalqueProjete[] = [];
  for (const variante of Array.isArray(enfants) ? enfants : []) variantes.push(await projeterUnCalque(variante, racine, true, ctx));
  const parDefaut = lectureNative(racine, 'defaultVariant');
  const nomDeLaVariante = estUnObjet(parDefaut) ? lectureNative(parDefaut, 'name') : undefined;
  const jeu: JeuProjete = {
    nom, proprietes: await definitions(racine, ctx),
    ...(typeof nomDeLaVariante === 'string' ? { varianteParDefaut: nomDeLaVariante } : {}),
  };
  return { jeu, variantes };
}

/**
 * La projection du component set ou du composant autonome `racine`, cédant la main par `cession` entre deux calques.
 * `figma.skipInvisibleInstanceChildren` vaut `false` pendant le parcours et reprend sa valeur ensuite, même sur une levée.
 * Lève quand `racine` n'est ni un component set ni un composant.
 */
export async function projeterLeComposant(racine: object, figma: PortDeLaProjection, cession: Cession): Promise<ProjectionDuComposant> {
  const avant = figma.skipInvisibleInstanceChildren;
  figma.skipInvisibleInstanceChildren = false;
  try {
    const contexte: Contexte = { figma, cession, pieces: {}, clesParId: new Map() };
    const corps = await projeterLeCorps(racine, contexte);
    return Object.keys(contexte.pieces).length ? { ...corps, pieces: contexte.pieces } : corps;
  } finally {
    figma.skipInvisibleInstanceChildren = avant;
  }
}
