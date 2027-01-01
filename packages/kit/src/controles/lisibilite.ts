/**
 * Ce qu'une correction d'alias change à l'écran (P58, 9.2 et étape 11). Une correction qui change le rendu est une question
 * (`cartesDAlias.ts`) : ce fichier lui donne les valeurs de chaque mode, avant et après, et les contrastes qu'elle fait gagner ou perdre.
 *
 * Les contrastes comparent les couleurs opaques d'un même dossier, dans chaque combinaison de modes, avec les corrections du défaut
 * appliquées ensemble. Une paire retenue atteint 4,5 dans la majorité des combinaisons et possède des scopes texte et fond, ou appartient
 * à un dossier de deux couleurs. Les autres pertes restent à vérifier, sans réponse partielle.
 *
 * Quand une paire devient illisible, le kit cherche les corrections à retirer pour qu'aucune ne le devienne : c'est la réponse partielle.
 *
 * Les faits JSON `rendus`, `contrastes`, `pertesAVerifier` et `valeursParMode` portent ces résultats. `partielle` dit `relier` ou `garder`.
 * `apercu` conserve la première valeur pour les lecteurs qui ne détaillent pas encore les modes.
 */
import { atteintLeSeuil, contraste, contrasteTronque } from '../emplois/contraste.js';
import { SEUILS_PAR_USAGE } from '../referentiel/contraste.js';
import { PROFONDEUR_D_ALIAS, hexaDeFigma, versOctet, versRgb8 } from '../emplois/couleur.js';
import { collectionParCle, fractionDeLOpacite, variableParCle, type CatalogueDeReference, type CollectionDuCatalogue, type ValeurDeMode, type VariableDuCatalogue } from './catalogue.js';
import { rangerLesAlias } from './cartesDAlias.js';
import type { Constat } from './constat.js';
import type { DossierDeComposants } from './dossiersDeComposants.js';
import { modeDuDossier } from './modeDuDossier.js';
import { porteeCompatible } from './portees.js';
import type { ChoixDePaire } from './pairesDeGroupes.js';
import { lireUneCouleur, type CouleurDeStyle } from './styles.js';

/** Une paire sous ce contraste après la correction, alors qu'elle atteignait `CONTRASTE_LISIBLE` avant, est une perte ; l'inverse est un gain. */
export const CONTRASTE_PERDU = SEUILS_PAR_USAGE.nonTexte;
export const CONTRASTE_LISIBLE = SEUILS_PAR_USAGE.texte;

/** La valeur d'une variable dans un mode, avant et après : une couleur en `#RRGGBB`, ou un texte. */
export interface RenduDeMode {
  readonly mode: string;
  readonly avant: string;
  readonly apres: string;
  /** Avec la réponse partielle, pour une variable qu'elle relie ; absent quand elle rend la même valeur que `apres`. */
  readonly partielle?: string;
}

/** Les deux couleurs d'une paire dans un mode, et leur contraste tronqué à une décimale. */
export interface PaireVue { readonly encre: string; readonly fond: string; readonly contraste: number }

export interface LigneDeContraste {
  readonly mode: string;
  /** `perte` : la correction rend la paire illisible. `gain` : elle la rend lisible. `illisible` : elle l'était et le reste. */
  readonly etat: 'perte' | 'gain' | 'illisible';
  readonly avant: PaireVue;
  readonly apres: PaireVue;
  /** Avec la réponse partielle ; absent quand le défaut n'en a pas. */
  readonly partielle?: PaireVue;
}

export interface PaireComparee {
  /** Les clés des deux variables. */
  readonly encre: string;
  readonly fond: string;
  /** Vrai quand les scopes de Figma disent laquelle est le texte et laquelle est le fond. */
  readonly sensConnu?: true;
  readonly raison?: 'scopes' | 'deux-couleurs';
  readonly lignes: readonly LigneDeContraste[];
}

const lireLeFait = <T>(constat: Constat, cle: string, vide: T): T => (typeof constat.faits[cle] === 'string' ? JSON.parse(constat.faits[cle] as string) as T : vide);

/** Les valeurs qui changent, par identifiant de correction. */
export const lireLesRendus = (constat: Constat): Readonly<Record<string, readonly RenduDeMode[]>> => lireLeFait(constat, 'rendus', {});
/** Les paires dont la lisibilité change, que porte le premier constat du défaut. */
export const lireLesContrastes = (constat: Constat): readonly PaireComparee[] => lireLeFait(constat, 'contrastes', []);

export interface ValeurParMode { readonly modes: readonly string[]; readonly valeur: string }
export const lireLesValeursParMode = (constat: Constat): readonly ValeurParMode[] => lireLeFait(constat, 'valeursParMode', []);


/** Les modes de chaque collection qu'une résolution lit ; une collection absente de la table n'a qu'un mode. */
type Contexte = ReadonlyMap<string, string>;
/** Les cibles que les corrections écrivent, par `variable\nmode`. */
type Ecrites = ReadonlyMap<string, string>;

const cleDeLigne = (variable: string, mode: string): string => `${variable}\n${mode}`;

/** La valeur au bout des alias, avec les opacités traversées. */
function valeurResolue(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, contexte: Contexte, ecrites: Ecrites, profondeur = 0): { valeur: unknown; opacite: number } | undefined {
  if (profondeur > PROFONDEUR_D_ALIAS) return undefined;
  const collection = collectionParCle(catalogue, variable.collection);
  const mode = contexte.get(variable.collection) ?? collection?.modeParDefaut ?? collection?.modes[0]?.id;
  if (mode === undefined) return undefined;
  const lue = variable.valeurs?.[mode];
  const cibleEcrite = ecrites.get(cleDeLigne(variable.cle, mode));
  const entree: ValeurDeMode | undefined = cibleEcrite === undefined ? lue
    : { alias: cibleEcrite, ...(lue && 'alias' in lue && lue.opacite ? { opacite: lue.opacite } : {}) };
  if (!entree) return undefined;
  const opacite = entree.opacite === undefined ? 1 : fractionDeLOpacite(catalogue, entree.opacite, (autre) => contexte.get(autre.cle) ?? autre.modeParDefaut) ?? undefined;
  if (opacite === undefined) return undefined;
  if ('valeur' in entree) return { valeur: entree.valeur, opacite };
  const cible = variableParCle(catalogue, entree.alias);
  const bout = cible && valeurResolue(catalogue, cible, contexte, ecrites, profondeur + 1);
  return bout && { valeur: bout.valeur, opacite: bout.opacite * opacite };
}

function couleurResolue(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, contexte: Contexte, ecrites: Ecrites): CouleurDeStyle | undefined {
  const bout = valeurResolue(catalogue, variable, contexte, ecrites);
  return bout && lireUneCouleur(bout.valeur, bout.opacite);
}

function valeurEcrite(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, contexte: Contexte, ecrites: Ecrites): string | undefined {
  if (variable.type === 'COLOR') {
    const couleur = couleurResolue(catalogue, variable, contexte, ecrites);
    return couleur && hexaDeFigma(couleur, { alpha: true });
  }
  const bout = valeurResolue(catalogue, variable, contexte, ecrites);
  return bout === undefined || bout.valeur === null || typeof bout.valeur === 'object' ? undefined : String(bout.valeur);
}

export const opaque = (couleur: CouleurDeStyle | undefined): couleur is CouleurDeStyle => couleur !== undefined && versOctet(couleur.a ?? 1) === 255;

/** Les collections que les alias de ces variables atteignent, avant et après les corrections. */
export function collectionsAtteintes(catalogue: CatalogueDeReference, variables: readonly VariableDuCatalogue[], ecrites: Ecrites): CollectionDuCatalogue[] {
  const vues = new Set<string>();
  const collections = new Map<string, CollectionDuCatalogue>();
  const suivre = (cle: string): void => {
    const variable = variableParCle(catalogue, cle);
    if (!variable || vues.has(cle)) return;
    vues.add(cle);
    const collection = collectionParCle(catalogue, variable.collection);
    if (collection) collections.set(collection.cle, collection);
    for (const [mode, entree] of Object.entries(variable.valeurs ?? {})) {
      if ('alias' in entree) suivre(entree.alias);
      if (entree.opacite && 'alias' in entree.opacite) suivre(entree.opacite.alias);
      const cible = ecrites.get(cleDeLigne(cle, mode));
      if (cible !== undefined) suivre(cible);
    }
  };
  for (const variable of variables) suivre(variable.cle);
  return [...collections.values()];
}

const autresQuiChangent = (collection: CollectionDuCatalogue, autres: readonly CollectionDuCatalogue[]): CollectionDuCatalogue[] =>
  autres.filter((autre) => autre.cle !== collection.cle && autre.modes.length >= 2);

/** Les modes qu'une autre collection prend face à `mode` : celui de même identifiant ou de même nom, sinon chacun des siens. */
function prisesDuMode(autre: CollectionDuCatalogue, mode: { id: string; nom: string }): { meme: CollectionDuCatalogue['modes'][number] | undefined; prises: CollectionDuCatalogue['modes'] } {
  const meme = autre.modes.find(({ id }) => id === mode.id) ?? modeDuDossier(autre.modes, mode.nom);
  return { meme, prises: meme ? [meme] : autre.modes };
}

/** Le nombre de contextes que `contextesDuMode` rendrait, sans les construire. */
export const nombreDeContextesDuMode = (collection: CollectionDuCatalogue, mode: { id: string; nom: string }, autres: readonly CollectionDuCatalogue[]): number =>
  autresQuiChangent(collection, autres).reduce((produit, autre) => produit * prisesDuMode(autre, mode).prises.length, 1);

/** Un contexte par combinaison de modes : la collection de la variable prend `mode`, les autres le mode de même nom, sinon chacun des leurs. */
export function contextesDuMode(collection: CollectionDuCatalogue, mode: { id: string; nom: string }, autres: readonly CollectionDuCatalogue[]): { contexte: Contexte; etiquette: string }[] {
  let contextes: { modes: [string, string][]; noms: string[] }[] = [{ modes: [[collection.cle, mode.id]], noms: [mode.nom] }];
  for (const autre of autresQuiChangent(collection, autres)) {
    const { meme, prises } = prisesDuMode(autre, mode);
    contextes = contextes.flatMap(({ modes, noms }) => prises.map((pris) => ({ modes: [...modes, [autre.cle, pris.id] as [string, string]], noms: meme ? noms : [...noms, pris.nom] })));
  }
  return contextes.map(({ modes, noms }) => ({ contexte: new Map(modes), etiquette: noms.join(', ') }));
}

const dossierDe = (variable: VariableDuCatalogue): string => variable.nom.split('/').slice(0, -1).join('/');
const cleDuDossier = (variable: VariableDuCatalogue): string => JSON.stringify([variable.collection, dossierDe(variable)]);

export function dossiersDeCouleurs(catalogue: CatalogueDeReference): Map<string, VariableDuCatalogue[]> {
  const dossiers = new Map<string, VariableDuCatalogue[]>();
  for (const variable of catalogue.variables) {
    if (variable.etat !== 'presente' || variable.type !== 'COLOR') continue;
    const cle = cleDuDossier(variable);
    const dossier = dossiers.get(cle);
    if (dossier) dossier.push(variable); else dossiers.set(cle, [variable]);
  }
  return dossiers;
}

/** Ce que les scopes de Figma permettent à une paire : l'ordre donné, l'ordre inverse, les deux, ou aucun. Une variable sans scope réglé convient partout. */
export function sensDeLaPaire(a: VariableDuCatalogue, b: VariableDuCatalogue): 'direct' | 'inverse' | 'inconnu' | null {
  const admet = ({ scopes }: VariableDuCatalogue, ...attendues: string[]): boolean => !scopes?.length || attendues.some((attendue) => porteeCompatible(scopes, attendue));
  const sur = (encre: VariableDuCatalogue, fond: VariableDuCatalogue): boolean => admet(encre, 'TEXT_FILL') && admet(fond, 'FRAME_FILL', 'SHAPE_FILL');
  const [direct, inverse] = [sur(a, b), sur(b, a)];
  if (!direct && !inverse) return null;
  const explicite = (encre: VariableDuCatalogue, fond: VariableDuCatalogue): boolean =>
    !!encre.scopes?.length && !encre.scopes.includes('ALL_SCOPES') && porteeCompatible(encre.scopes, 'TEXT_FILL')
    && !!fond.scopes?.length && !fond.scopes.includes('ALL_SCOPES') && ['FRAME_FILL', 'SHAPE_FILL'].some(scope => porteeCompatible(fond.scopes ?? [], scope));
  return direct && explicite(a, b) && !inverse ? 'direct' : inverse && explicite(b, a) && !direct ? 'inverse' : 'inconnu';
}

interface PaireDeDossier {
  readonly encre: VariableDuCatalogue;
  readonly fond: VariableDuCatalogue;
  readonly sensConnu: boolean;
  readonly deuxCouleurs: boolean;
  /** Les combinaisons de modes que les corrections touchent. */
  readonly contextes: readonly ContexteNomme[];
  /** Toutes celles de la collection : elles disent si la paire est un texte sur son fond. */
  readonly tous: readonly ContexteNomme[];
}
export interface ContexteNomme { readonly contexte: Contexte; readonly etiquette: string }

/** La résolution d'une couleur dans un contexte pour un même lot de corrections, gardée d'une paire à l'autre. */
export function lecteurDeCouleurs(catalogue: CatalogueDeReference, ecrites: Ecrites): (variable: VariableDuCatalogue, contexte: Contexte) => CouleurDeStyle | undefined {
  const lues = new Map<Contexte, Map<string, CouleurDeStyle | undefined>>();
  return (variable, contexte) => {
    const duContexte = lues.get(contexte) ?? new Map<string, CouleurDeStyle | undefined>();
    lues.set(contexte, duContexte);
    if (!duContexte.has(variable.cle)) duContexte.set(variable.cle, couleurResolue(catalogue, variable, contexte, ecrites));
    return duContexte.get(variable.cle);
  };
}
type Lecteur = ReturnType<typeof lecteurDeCouleurs>;

/** Le contraste exact d'une paire dans un contexte ; `undefined` quand une des couleurs manque ou laisse voir ce qu'elle couvre. */
function contrasteDe(lire: Lecteur, { encre, fond }: Pick<PaireDeDossier, 'encre' | 'fond'>, contexte: Contexte): { exact: number; vue: PaireVue } | undefined {
  const [dessus, dessous] = [lire(encre, contexte), lire(fond, contexte)];
  if (!opaque(dessus) || !opaque(dessous)) return undefined;
  const exact = contraste(versRgb8(dessus), versRgb8(dessous));
  return { exact, vue: { encre: hexaDeFigma(dessus), fond: hexaDeFigma(dessous), contraste: contrasteTronque(exact, 1) } };
}

export const estLisible = (exact: number): boolean => atteintLeSeuil(exact, CONTRASTE_LISIBLE);
const estIllisible = (exact: number): boolean => !atteintLeSeuil(exact, CONTRASTE_PERDU);

/** Les pertes et les gains d'un lot de corrections, et le nombre de pertes où entre chaque variable. */
function bilan(paires: readonly PaireDeDossier[], avant: Lecteur, apres: Lecteur): { pertes: number; gains: number; parVariable: Map<string, number> } {
  let [pertes, gains] = [0, 0];
  const parVariable = new Map<string, number>();
  for (const paire of paires) for (const { contexte } of paire.contextes) {
    const [a, b] = [contrasteDe(avant, paire, contexte), contrasteDe(apres, paire, contexte)];
    if (!a || !b) continue;
    if (estIllisible(a.exact) && estLisible(b.exact)) gains += 1;
    if (!estLisible(a.exact) || !estIllisible(b.exact)) continue;
    pertes += 1;
    for (const { cle } of [paire.encre, paire.fond]) parVariable.set(cle, (parVariable.get(cle) ?? 0) + 1);
  }
  return { pertes, gains, parVariable };
}

/** Au-delà, la recherche d'une réponse partielle ne se fait pas : chaque retrait recalcule toutes les paires. */
const VARIABLES_A_ESSAYER = 16;

/**
 * Les variables que la réponse partielle relie : le kit retire une à une celles qui laissent le moins de pertes, puis le plus de gains,
 * jusqu'à ce qu'aucune paire ne devienne illisible. `null` sans perte, ou quand il ne reste rien à relier.
 */
function chercherLaReponsePartielle(paires: readonly PaireDeDossier[], reliees: readonly string[], avant: Lecteur, lecteurAvec: (cles: ReadonlySet<string>) => Lecteur): ReadonlySet<string> | null {
  let retenues = new Set(reliees);
  let etat = bilan(paires, avant, lecteurAvec(retenues));
  if (etat.pertes === 0) return null;
  while (etat.pertes > 0) {
    const essais = [...retenues].filter((cle) => etat.parVariable.has(cle)).sort((a, b) => etat.parVariable.get(b)! - etat.parVariable.get(a)!).slice(0, VARIABLES_A_ESSAYER)
      .map((cle) => { const reste = new Set([...retenues].filter((autre) => autre !== cle)); return { reste, etat: bilan(paires, avant, lecteurAvec(reste)) }; });
    if (essais.length === 0) return null;
    const meilleur = essais.reduce((a, b) => (b.etat.pertes < a.etat.pertes || (b.etat.pertes === a.etat.pertes && b.etat.gains > a.etat.gains) ? b : a));
    ({ reste: retenues, etat } = meilleur);
  }
  return retenues.size === 0 ? null : retenues;
}

const EFFETS = ['rendus', 'contrastes', 'pertesAVerifier', 'partielle', 'apercu', 'valeursParMode'] as const;

/** Pose `apercu` : la valeur que la variable a aujourd'hui dans le premier mode jugé, que les cartes montrent à côté de son nom. */
function poserLApercu(catalogue: CatalogueDeReference, constat: Constat): void {
  const variable = variableParCle(catalogue, String(constat.faits.cle));
  const collection = variable && collectionParCle(catalogue, variable.collection);
  if (!variable || !collection) return;
  constat.faits.nombreDeModesDeLaCollection = collection.modes.length;
  const juges = new Set([...(constat.corrections ?? []).flatMap(({ cible }) => cible.mode ?? []), ...String(constat.faits.idsDesModes ?? constat.faits.idDuMode ?? '').split('\n')]);
  const groupes = new Map<string, { modes: string[]; valeur: string }>();
  const autres = collectionsAtteintes(catalogue, [variable], new Map());
  for (const mode of collection.modes.filter(({ id }) => juges.has(id))) {
    const [{ contexte }] = contextesDuMode(collection, mode, autres);
    const valeur = valeurEcrite(catalogue, variable, contexte, new Map());
    if (valeur === undefined) continue;
    const cible = constat.corrections?.find(correction => correction.cible.mode === mode.id)?.apres.cle;
    const cle = JSON.stringify([valeur, cible]);
    const groupe = groupes.get(cle) ?? { modes: [], valeur };
    groupe.modes.push(mode.nom);
    groupes.set(cle, groupe);
  }
  const valeurs = [...groupes.values()];
  if (valeurs.length > 0) {
    constat.faits.apercu = valeurs[0].valeur;
    constat.faits.valeursParMode = JSON.stringify(valeurs);
  }
}

/** Pose les effets d'un défaut sur ses constats. */
function poserLesEffetsDuDefaut(catalogue: CatalogueDeReference, constats: readonly Constat[], voisinesDe: (variable: VariableDuCatalogue) => readonly VariableDuCatalogue[], pairesDeclarees: readonly ChoixDePaire[]): void {
  const liens = constats.flatMap((constat) => (constat.corrections ?? []).flatMap((correction) => {
    const variable = variableParCle(catalogue, String(correction.cible.variable));
    const { mode } = correction.cible;
    const cible = correction.apres.cle;
    return variable && mode !== undefined && cible !== undefined ? [{ constat, correction, variable, mode, cible }] : [];
  }));
  const ecritesPour = (cles?: ReadonlySet<string>): Ecrites => new Map(liens.flatMap(({ variable, mode, cible }) => (cles === undefined || cles.has(variable.cle) ? [[cleDeLigne(variable.cle, mode), cible] as const] : [])));
  const ecrites = ecritesPour();
  const lus: { constat: Constat; correction: string; variable: VariableDuCatalogue; vus: (RenduDeMode & { contexte: Contexte })[] }[] = [];
  // Les contextes d'un dossier de couleurs se lisent une fois pour toutes ses paires.
  const dossiers = new Map<readonly VariableDuCatalogue[], Set<string>>();
  for (const { constat, correction, variable, mode } of liens) {
    const collection = collectionParCle(catalogue, variable.collection);
    const lu = collection?.modes.find(({ id }) => id === mode);
    if (!collection || !lu) continue;
    const vus = contextesDuMode(collection, lu, collectionsAtteintes(catalogue, [variable], ecrites)).flatMap(({ contexte, etiquette }) => {
      const [avant, apres] = [valeurEcrite(catalogue, variable, contexte, new Map()), valeurEcrite(catalogue, variable, contexte, ecrites)];
      return avant === undefined || apres === undefined ? [] : [{ mode: etiquette, avant, apres, contexte }];
    });
    if (vus.length > 0) lus.push({ constat, correction: correction.id, variable, vus });
    if (variable.type === 'COLOR') { const voisines = voisinesDe(variable); dossiers.set(voisines, (dossiers.get(voisines) ?? new Set()).add(mode)); }
  }

  const avant = lecteurDeCouleurs(catalogue, new Map());
  const apres = lecteurDeCouleurs(catalogue, ecrites);
  const corrigees = new Set(liens.map(({ variable }) => variable.cle));
  // Une variable dont l'alias passe par une variable corrigée change aussi : on la lit avant et après plutôt que de suivre la chaîne.
  // Une variable n'a qu'un dossier, donc qu'une liste de contextes : sa réponse se garde d'une paire à l'autre.
  const changees = new Map<string, boolean>();
  const change = (variable: VariableDuCatalogue, contextes: readonly ContexteNomme[]): boolean => {
    let lue = changees.get(variable.cle);
    if (lue === undefined) {
      lue = corrigees.has(variable.cle) || contextes.some(({ contexte }) => JSON.stringify(avant(variable, contexte)) !== JSON.stringify(apres(variable, contexte)));
      changees.set(variable.cle, lue);
    }
    return lue;
  };
  const paires: PaireDeDossier[] = [];
  for (const [variables, modes] of dossiers) {
    const collection = collectionParCle(catalogue, variables[0].collection)!;
    const autres = collectionsAtteintes(catalogue, variables, ecrites);
    const parMode = collection.modes.map((mode) => ({ touche: modes.has(mode.id), contextes: contextesDuMode(collection, mode, autres) }));
    const tous = parMode.flatMap(({ contextes }) => contextes);
    const touches = parMode.flatMap(({ touche, contextes }) => (touche ? contextes : []));
    variables.forEach((a, rang) => {
      for (const b of variables.slice(rang + 1)) {
        if (!change(a, tous) && !change(b, tous)) continue;
        const sens = sensDeLaPaire(a, b);
        if (sens !== null) paires.push({ encre: sens === 'inverse' ? b : a, fond: sens === 'inverse' ? a : b, sensConnu: sens !== 'inconnu', deuxCouleurs: variables.length === 2, contextes: touches, tous });
      }
    });
  }
  const majoritaire = (paire: PaireDeDossier, lire: Lecteur): boolean => {
    const lus = paire.tous.flatMap(({ contexte }) => contrasteDe(lire, paire, contexte) ?? []);
    return lus.filter(({ exact }) => estLisible(exact)).length * 2 > lus.length;
  };
  const lisibles = paires.filter(paire => (paire.sensConnu || paire.deuxCouleurs) && [avant, apres].some(lire => majoritaire(paire, lire)));
  const pertesAVerifier = paires.filter(paire => !paire.sensConnu && !paire.deuxCouleurs && dansLeGroupeOppose(paire));
  function dansLeGroupeOppose(paire: PaireDeDossier): boolean {
    const collection = collectionParCle(catalogue, paire.encre.collection)!;
    return pairesDeclarees.filter(p => p.choix === 'comparer' && p.collection === collection.nom).every(p => {
      const cote = [p.a, p.b].find(groupe => paire.encre.nom.startsWith(`${groupe}/`) && paire.fond.nom.startsWith(`${groupe}/`));
      if (!cote) return true;
      const oppose = cote === p.a ? p.b : p.a;
      const jumelle = (variable: VariableDuCatalogue) => catalogue.variables.find(v => v.collection === variable.collection && v.etat === 'presente' && v.type === 'COLOR' && v.nom === `${oppose}${variable.nom.slice(cote.length)}`);
      const encre = jumelle(paire.encre);
      const fond = jumelle(paire.fond);
      if (!encre || !fond) return true;
      const tous = collection.modes.flatMap(mode => contextesDuMode(collection, mode, collectionsAtteintes(catalogue, [encre, fond], new Map())));
      return majoritaire({ ...paire, encre, fond, tous }, avant);
    });
  }
  const lecteurAvec = (cles: ReadonlySet<string>): Lecteur => lecteurDeCouleurs(catalogue, ecritesPour(cles));
  const partielle = chercherLaReponsePartielle(lisibles, [...corrigees], avant, lecteurAvec);
  const enPartie = partielle && lecteurAvec(partielle);
  const ecritesEnPartie = partielle && ecritesPour(partielle);
  const rendus = new Map<Constat, Record<string, RenduDeMode[]>>();
  for (const { constat, correction, variable, vus } of lus) {
    const complets = vus.map(({ contexte, ...rendu }): RenduDeMode => {
      const valeur = ecritesEnPartie && partielle.has(variable.cle) ? valeurEcrite(catalogue, variable, contexte, ecritesEnPartie) : undefined;
      return valeur === undefined || valeur === rendu.apres ? rendu : { ...rendu, partielle: valeur };
    });
    const changes = complets.filter(({ avant, apres, partielle: valeur }) => avant !== apres || (valeur !== undefined && valeur !== avant));
    rendus.set(constat, { ...rendus.get(constat), [correction]: changes.length > 0 ? changes : complets.slice(0, 1) });
  }
  for (const [constat, parCorrection] of rendus) constat.faits.rendus = JSON.stringify(parCorrection);
  // Sans scope, le fond d'une paire est la variable que le plus de couleurs du dossier rendent lisible.
  const partenaires = new Map<string, number>();
  for (const { encre, fond } of lisibles) for (const { cle } of [encre, fond]) partenaires.set(cle, (partenaires.get(cle) ?? 0) + 1);
  const comparer = (liste: readonly PaireDeDossier[], seulementLesPertes = false): PaireComparee[] => liste.flatMap((lue): PaireComparee[] => {
    const inverser = !lue.sensConnu && partenaires.get(lue.encre.cle)! > partenaires.get(lue.fond.cle)!;
    const paire = inverser ? { ...lue, encre: lue.fond, fond: lue.encre } : lue;
    const lignes = paire.contextes.flatMap(({ contexte, etiquette }): LigneDeContraste[] => {
      const [a, b] = [contrasteDe(avant, paire, contexte), contrasteDe(apres, paire, contexte)];
      if (!a || !b) return [];
      const etat = estIllisible(a.exact) && estLisible(b.exact) ? 'gain' : estLisible(a.exact) && estIllisible(b.exact) ? 'perte' : estIllisible(a.exact) && estIllisible(b.exact) ? 'illisible' : null;
      const milieu = enPartie && contrasteDe(enPartie, paire, contexte);
      return etat === null || (seulementLesPertes && etat !== 'perte') ? [] : [{ mode: etiquette, etat, avant: a.vue, apres: b.vue, ...(!seulementLesPertes && milieu ? { partielle: milieu.vue } : {}) }];
    });
    const change = lignes.some(({ etat }) => etat !== 'illisible');
    return lignes.length === 0 || (!change && !paire.sensConnu) ? [] : [{ encre: paire.encre.cle, fond: paire.fond.cle, ...(paire.sensConnu ? { sensConnu: true as const, raison: 'scopes' as const } : paire.deuxCouleurs ? { raison: 'deux-couleurs' as const } : {}), lignes }];
  });
  const comparees = comparer(lisibles);
  if (comparees.length > 0) constats[0].faits.contrastes = JSON.stringify(comparees);
  const pertes = comparer(pertesAVerifier, true);
  if (pertes.length > 0) constats[0].faits.pertesAVerifier = JSON.stringify(pertes);
  if (partielle) for (const constat of constats) constat.faits.partielle = (constat.corrections ?? []).some(({ cible }) => partielle.has(String(cible.variable))) ? 'relier' : 'garder';
}

/**
 * Pose les effets des questions d'alias que leurs corrections portent. `dossiers` donne les composants du fichier, dont le rangement dépend.
 * `seulement` limite le calcul au défaut d'un constat, après une réponse du designer.
 */
export function poserLesEffetsDAlias(catalogue: CatalogueDeReference, constats: readonly Constat[], dossiers: readonly DossierDeComposants[] = [], seulement?: string, paires: readonly ChoixDePaire[] = []): void {
  if (catalogue.architecture !== 'libre') return;
  const parDossier = dossiersDeCouleurs(catalogue);
  for (const { etat, constats: membres } of rangerLesAlias(constats, dossiers).flatMap(({ defauts }) => defauts)) {
    if (seulement !== undefined && !membres.some(({ id }) => id === seulement)) continue;
    for (const constat of membres) {
      for (const effet of EFFETS) delete constat.faits[effet];
      poserLApercu(catalogue, constat);
    }
    // Une question qui propose des variables attend sa réponse : ses corrections ne s'écrivent pas encore.
    if (etat !== 'question' || membres.some(({ question }) => question !== undefined)) continue;
    poserLesEffetsDuDefaut(catalogue, membres, (variable) => parDossier.get(cleDuDossier(variable)) ?? [variable], paires);
  }
}
