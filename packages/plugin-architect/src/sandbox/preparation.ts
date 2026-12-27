/**
 * Le domaine `preparation` : préparer les tokens d'un composant dans le fichier des composants, ranger et échanger la préparation,
 * créer ses variables dans le fichier des tokens, puis lier les layers au retour.
 *
 * `preparer` lit le relevé de l'analyse `analyse` et le catalogue de la library, et rend le plan du kit (`preparerLesTokens`) ; avec
 * `ranger` et aucune question ouverte, il range la préparation dans `figma.clientStorage` (`preparations.ts`). Une analyse périmée
 * ou remplacée ne produit rien (`analyse-perimee`). Hors UCM, rien ne se prépare, ne se crée ni ne se lie.
 *
 * Avec `ranger`, les réponses `nom:…` de la préparation renomment les calques qu'elles couvrent, dans le fichier ouvert, par `acces.renommer`
 * (`ecrireLeLot`, un seul point d'annulation), sous la place d'écriture : `occupe` sinon. Un renommage sauté (sous une instance, maître distant)
 * n'empêche pas le rangement ; `renommages` du message `preparations` le dit. L'écriture périme l'analyse.
 *
 * `creer-variables` écrit par `ecriture/variables.ts`, sous la place d'écriture : une autre opération en cours rend `occupe`. Après
 * une écriture, l'analyse éventuelle est périmée. `lier-preparation` ne s'ouvre que sur le composant dont la clé de jeu est celle
 * de la préparation (`autre-composant` sinon) ; il retient les liaisons dans l'analyse, et `appliquer-corrections` les écrit par
 * `ecrireLeLot`. `lire-texte` envoie aussi `regles-recues` quand le texte porte des règles.
 */
import {
  cheminComplet, cheminDeLaVariable, collectionDuCatalogue, estDuComposant, fractionDeLOpacite, preparerLesTokens, PROFONDEUR_D_ALIAS, variableDuCatalogue, variablesParCheminComplet,
  type CatalogueDeReference, type CollectionDuCatalogue, type Correction, type LieuDePreparation, type OptionsDeLaPreparation, type PreparationDesTokens, type ReponsesDePreparation, type VariableDuCatalogue,
} from '@ucm-kit/core/controles';
import { modeDuThemeReconnu, documentEnUcmComplet } from '@ucm-kit/core/referentiel';
import { lireLesLibraries, type PortDeBibliotheque } from 'ucm-plugin-socle/src/bibliotheque';

import { catalogueDuFichier, chargerLesValeurs, lireLeCatalogueDeLibrary } from '../catalogue';
import { lireLaLibraryRangee } from '../ecriture/configuration';
import { ecrireLeLot, type ResultatDUnLot } from '../ecriture/liaisons';
import { creerLesVariables, type OptionsDeCreation, type ResultatDeCreation } from '../ecriture/variables';
import { idsDesLocales, lireLesVariables } from '../lecture';
import type { ApercusDePreparation, CibleApercue, DemandeDePreparation, MessageDePreparation, PreparationVue, RenommagesDePreparation } from '../messages/preparation';
import { hexaDeCouleur } from '../modele';
import {
  COUCHE_DES_COMPOSANTS, COUCHE_DES_COULEURS, COUCHE_DES_TAILLES, identifiantDePreparation, liaisonsDeLaPreparation, lireLeTexte, lireLesPreparations, preparationDuPlan, rangerUnePreparation,
  rangerLesEtatsDePreparation, reglesRecuesDeLaPreparation, retirerUnePreparation, texteDeLaPreparation, trouverUnePreparation,
  type PortDeStockage, type PreparationRangee, type SourceDePreparation,
} from '../preparations';
import {
  correctionsDeLAnalyse, fixerUneCorrection, nomsDesIconesDeLAnalyse, perimerApresUneEcriture, prendreLaPlaceDUneEcriture, releveDeLAnalyse,
} from './analyse';
import { liaisonsRetenues, libraryDeReference } from './bibliotheque';

import type { Contexte, Traiter } from './contexte';
import { portDeLecture } from './lectureDeFigma';

export const TYPES: readonly DemandeDePreparation['type'][] = [
  'preparer', 'lire-preparations', 'lire-texte', 'creer-variables', 'abandonner-preparation', 'copier-preparation', 'lier-preparation',
];

type Releve = NonNullable<ReturnType<typeof releveDeLAnalyse>>;
type MessagePlan = Extract<MessageDePreparation, { type: 'plan-de-preparation' }>;
type MessageLiaisons = Extract<MessageDePreparation, { type: 'liaisons-preparees' }>;

/** Les lectures et les écritures du domaine : le sandbox donne celles de Figma, les tests des doubles. */
export interface Acces {
  /** Le catalogue du plan : theme, layout et components, valeurs chargées pour ce qui sert ; `null` quand rien ne se lit. */
  catalogue(contexte: Contexte, releve: Releve): Promise<CatalogueDeReference | null>;
  /** Les clés des variables de `components` que la library publiée porte, par chemin complet réel (`components/Button/…`), casse comprise ; `null` quand la library ne se lit pas. */
  publiees(contexte: Contexte): Promise<ReadonlyMap<string, readonly string[]> | null>;
  creer(preparation: PreparationRangee, options: OptionsDeCreation): Promise<ResultatDeCreation>;
  /** Écrit les renommages de calques que les réponses de nom demandent, en un seul lot et sous un seul point d'annulation. */
  renommer(corrections: readonly Correction[]): Promise<ResultatDUnLot>;
  /** Le fichier ouvert : son nom et sa clé servie par Figma, `null` quand elle ne l'est pas. */
  fichier(contexte: Contexte): { nom: string; cle: string | null };
  identifiant(): string;
  maintenant(): string;
}

/** Les noms de la library choisie, sans valeur ; `aucune` quand aucune library n'est choisie, `illisible` quand Figma ne rend pas les siens. */
async function libraryLue({ figma }: Contexte): Promise<CatalogueDeReference | 'aucune' | 'illisible'> {
  try {
    const lecture = await lireLesLibraries(figma as unknown as PortDeBibliotheque);
    if (lecture.etat !== 'lue') return 'illisible';
    const choisie = libraryDeReference(lecture.collections, liaisonsRetenues(), lireLaLibraryRangee(figma));
    if (choisie === null) return lecture.illisibles.length > 0 ? 'illisible' : 'aucune';
    const catalogue = await lireLeCatalogueDeLibrary(figma as unknown as PortDeBibliotheque, choisie, lecture);
    return catalogue.etat === 'lu' ? catalogue.catalogue : 'illisible';
  } catch {
    return 'illisible';
  }
}

/**
 * Les clés des variables de `components` de la library, par chemin complet : `components/Button/…` pour la variable `Button/…`. Un chemin que
 * plusieurs variables portent (deux collections `components`) garde toutes leurs clés, rangées par clé : l'ordre de lecture ne change rien.
 */
export function variablesPubliees(nommes: CatalogueDeReference): ReadonlyMap<string, readonly string[]> {
  const composants = new Map(nommes.collections.filter((collection) => collection.role === COUCHE_DES_COMPOSANTS).map((collection) => [collection.cle, collection] as const));
  const parChemin = new Map<string, Set<string>>();
  for (const variable of nommes.variables) {
    const collection = composants.get(variable.collection);
    if (!collection) continue;
    const chemin = cheminComplet(variable.nom, collection);
    const cles = parChemin.get(chemin) ?? new Set<string>();
    cles.add(variable.cle);
    parChemin.set(chemin, cles);
  }
  return new Map([...parChemin].map(([chemin, cles]) => [chemin, [...cles].sort()] as const));
}

/**
 * Les clés des variables que la préparation d'un jeu charge dans la library : les tailles, et les variables de `components` que le
 * jeu possède (`estDuComposant`) : `Button`, `IconButton` ou `Text Field` sont reconnus quelle que soit la casse que le designer a écrite.
 */
export function clesAChargerPourLeJeu(nommes: CatalogueDeReference, jeu: string): string[] {
  const collections = new Map(nommes.collections.map((collection) => [collection.cle, collection] as const));
  return nommes.variables
    .filter((variable) => {
      const collection = collections.get(variable.collection);
      if (collection?.role === COUCHE_DES_TAILLES) return true;
      return collection?.role === COUCHE_DES_COMPOSANTS && estDuComposant(cheminDeLaVariable(variable.nom, collection).join('/'), jeu);
    })
    .map((variable) => variable.cle);
}

const ACCES_DE_FIGMA: Acces = {
  async catalogue(contexte, releve) {
    const { figma } = contexte;
    const nommes = await libraryLue(contexte);
    if (typeof nommes !== 'string') {
      // Les tailles se comparent en pixels, et une variable du composant se compare à ses cibles : on n'importe que celles-là.
      return (await chargerLesValeurs(portDeLecture(figma), nommes, clesAChargerPourLeJeu(nommes, releve.jeu.nom))).catalogue;
    }
    // Sans library, le fichier ouvert porte lui-même theme, layout et components.
    const port = portDeLecture(figma);
    const locales = await port.getLocalVariablesAsync();
    const lues = await lireLesVariables(port, locales.map((variable) => variable.id), { annulee: () => false }, idsDesLocales(locales));
    if (!lues) return null;
    const duFichier = catalogueDuFichier({ collections: [...lues.collections.values()], variables: [...lues.variables.values()] }, documentEnUcmComplet(figma.root) ? 'ucm' : 'libre');
    // Une library qui ne se lit pas a peut-être le theme qui manque au fichier : le refus le dit, au lieu d'annoncer un theme absent.
    return nommes === 'illisible' && !duFichier.collections.some(({ role }) => role === COUCHE_DES_COULEURS) ? null : duFichier;
  },
  async publiees(contexte) {
    const nommes = await libraryLue(contexte);
    if (typeof nommes === 'string') return null;
    return variablesPubliees(nommes);
  },
  creer: (preparation, options) => creerLesVariables(preparation, options),
  renommer: (corrections) => ecrireLeLot(corrections),
  fichier: ({ figma }) => ({ nom: figma.root.name, cle: typeof figma.fileKey === 'string' && figma.fileKey !== '' ? figma.fileKey : null }),
  identifiant: () => identifiantDePreparation(),
  maintenant: () => new Date().toISOString(),
};

const stockageDe = (contexte: Contexte): PortDeStockage => contexte.figma.clientStorage;

/** Une préparation rangée telle que l'interface la voit. */
export function vueDeLaPreparation(preparation: PreparationRangee): PreparationVue {
  return {
    id: preparation.id, source: preparation.source, creeLe: preparation.creeLe, regles: preparation.regles,
    variables: preparation.variables.map(({ layers, ...reste }) => ({ ...reste, layers: layers.length, etat: preparation.etats?.[reste.nom] ?? 'a-creer' })),
  };
}

async function envoyerLesPreparations(contexte: Contexte, nouvelle?: string, renommages?: RenommagesDePreparation): Promise<void> {
  const preparations = (await lireLesPreparations(stockageDe(contexte))).map(vueDeLaPreparation);
  contexte.envoyer({ type: 'preparations', preparations, ...(nouvelle === undefined ? {} : { nouvelle }), ...(renommages === undefined ? {} : { renommages }) });
}

/** Le nombre de plans que le sandbox recalcule pour les aperçus : au-delà, les questions suivantes n'en ont pas. */
const PLANS_D_APERCU_MAX = 40;

const cleDuLieu = (lieu: LieuDePreparation): string => `${lieu.variant}\u0000${lieu.layer}\u0000${lieu.champ}\u0000${lieu.indice ?? ''}`;

/** La couleur Light d'une variable du catalogue, alias suivis et opacités multipliées ; `undefined` quand une valeur manque en chemin, ou quand plusieurs clés portent ce chemin. */
function couleurDeLaCible(catalogue: CatalogueDeReference, nom: string): string | undefined {
  const candidates = variablesParCheminComplet(catalogue, nom);
  let variable: VariableDuCatalogue | 'absente' = candidates.length === 1 ? candidates[0] : 'absente';
  const modeLight = (modes: CollectionDuCatalogue['modes']) => modes.find((candidat) => modeDuThemeReconnu(candidat.nom) === 'light') ?? modes[0];
  let opacite = 1;
  for (let tour = 0; tour <= PROFONDEUR_D_ALIAS; tour += 1) {
    if (variable === 'absente' || variable.type !== 'COLOR' || variable.etat !== 'presente' || !variable.valeurs) return undefined;
    const collection = collectionDuCatalogue(catalogue, variable.collection);
    const mode = collection === 'absente' ? undefined : modeLight(collection.modes);
    const valeur = mode ? variable.valeurs[mode.id] : Object.values(variable.valeurs)[0];
    if (!valeur) return undefined;
    if (valeur.opacite) {
      const fraction = fractionDeLOpacite(catalogue, valeur.opacite, ({ modes }) => modeLight(modes)?.id);
      if (fraction === null) return undefined;
      opacite *= fraction;
    }
    if ('alias' in valeur) { variable = variableDuCatalogue(catalogue, valeur.alias); continue; }
    const couleur = valeur.valeur as { r?: unknown; g?: unknown; b?: unknown; a?: unknown } | null;
    if (!couleur || typeof couleur.r !== 'number' || typeof couleur.g !== 'number' || typeof couleur.b !== 'number') return undefined;
    return hexaDeCouleur({ r: couleur.r, g: couleur.g, b: couleur.b, a: (typeof couleur.a === 'number' ? couleur.a : 1) * opacite }).hexa;
  }
  return undefined;
}

/**
 * Pour chaque question et chaque candidat, ce que viseraient les variables qui attendent la question et n'ont encore aucune cible :
 * le plan est recalculé avec cette seule réponse de plus. Une variable qui attend encore une autre question ne montre rien.
 */
function apercusDuPlan(releve: Releve, catalogue: CatalogueDeReference, reponses: ReponsesDePreparation, plan: PreparationDesTokens, options: OptionsDeLaPreparation): ApercusDePreparation {
  const apercus: Record<string, Record<string, CibleApercue[]>> = {};
  let restants = PLANS_D_APERCU_MAX;
  for (const question of plan.questions) {
    const lieux = new Set(plan.variables
      .filter((variable) => variable.vise === null && variable.attend.includes(question.id))
      .flatMap((variable) => variable.concerne.map(cleDuLieu)));
    if (lieux.size === 0) continue;
    for (const candidat of question.candidats) {
      if (restants === 0) return apercus;
      restants -= 1;
      // Une question à deux clés de même nom se répond par la clé.
      const reponse = candidat.cle ?? candidat.nom;
      const suppose = preparerLesTokens(releve, catalogue, { ...reponses, [question.id]: reponse }, options);
      const roles = new Set<string>();
      const cibles: CibleApercue[] = [];
      for (const variable of suppose.variables) {
        const { vise } = variable;
        const role = variable.nom.split('/').at(-1) ?? variable.nom;
        if (!vise || roles.has(role) || !variable.concerne.some((lieu) => lieux.has(cleDuLieu(lieu)))) continue;
        roles.add(role);
        const couleur = variable.type === 'COLOR' ? couleurDeLaCible(catalogue, vise.nom) : undefined;
        cibles.push({
          role, cible: vise.nom,
          ...(vise.crans ? { crans: vise.crans } : {}), ...(vise.valeur === undefined ? {} : { valeur: vise.valeur }), ...(couleur === undefined ? {} : { couleur }),
        });
      }
      if (cibles.length > 0) (apercus[question.id] ??= {})[reponse] = cibles;
    }
  }
  return apercus;
}

/** La valeur en dur, en pixels, de chaque variable `FLOAT` du plan, quand tous ses layers la portent à l'identique. */
function mesuresDuPlan(releve: Releve, plan: PreparationDesTokens): Record<string, number> {
  const mesures: Record<string, number> = {};
  for (const variable of plan.variables) {
    if (variable.type !== 'FLOAT') continue;
    const valeurs = variable.concerne.map((lieu) => releve.variants.find((variant) => variant.id === lieu.variant)
      ?.layers.find((layer) => layer.id === lieu.layer)?.valeursEnDur.find((dure) => dure.champ === lieu.champ)?.valeur);
    const [premiere] = valeurs;
    if (premiere !== undefined && valeurs.every((valeur) => valeur === premiere)) mesures[variable.nom] = premiere;
    // Une taille déjà liée hors du composant n'a pas de valeur en dur : sa mesure est celle de la variable que le token aliase.
    else if (valeurs.every((valeur) => valeur === undefined) && variable.vise?.valeur !== undefined) mesures[variable.nom] = variable.vise.valeur;
  }
  return mesures;
}

async function preparer(demande: Extract<DemandeDePreparation, { type: 'preparer' }>, acces: Acces, contexte: Contexte): Promise<void> {
  const { analyse } = demande;
  const rendre = (plan: MessagePlan['plan'], refus: MessagePlan['refus'], detail: Pick<MessagePlan, 'apercus' | 'mesures'> & Pick<Partial<MessagePlan>, 'renommages'> = { apercus: {}, mesures: {} }): void =>
    contexte.envoyer({ type: 'plan-de-preparation', analyse, plan, refus, ...detail });
  const releve = correctionsDeLAnalyse(analyse) === null ? null : releveDeLAnalyse(analyse);
  if (!releve) return rendre(null, 'analyse-perimee');
  if (!documentEnUcmComplet(contexte.figma.root)) return rendre(null, 'hors-ucm');
  let catalogue: CatalogueDeReference | null;
  try { catalogue = await acces.catalogue(contexte, releve); } catch { catalogue = null; }
  // Une lecture longue peut laisser passer une écriture ou une autre sélection : l'analyse est relue avant de répondre.
  if (correctionsDeLAnalyse(analyse) === null) return rendre(null, 'analyse-perimee');
  if (!catalogue) return rendre(null, 'library-illisible');
  if (!catalogue.collections.some((collection) => collection.role === COUCHE_DES_COULEURS)) return rendre(null, 'sans-cibles');

  // Les règles `@icons` de l'analyse : un calque qu'une règle cite ne se renomme pas, même par une réponse de nom.
  const options: OptionsDeLaPreparation = { nomsDesIcones: nomsDesIconesDeLAnalyse(analyse) };
  const plan = preparerLesTokens(releve, catalogue, demande.reponses, options);
  const detail = (): Pick<MessagePlan, 'apercus' | 'mesures'> => ({ apercus: apercusDuPlan(releve, catalogue, demande.reponses, plan, options), mesures: mesuresDuPlan(releve, plan) });
  // Deux collections de même rôle : le plan se montre avec toutes les clés candidates, mais rien ne se range ni ne se crée (P31, 3.31).
  if ((plan.collectionsEnDouble?.length ?? 0) > 0) return rendre(plan, 'collections-en-double', detail());
  if (demande.ranger !== true) return rendre(plan, null, detail());
  const fichier = acces.fichier(contexte);
  const source: SourceDePreparation = { fichier: fichier.nom, cleDuFichier: fichier.cle, jeu: { cle: analyse.sujet, nom: releve.jeu.nom } };
  const modes = catalogue.collections.find((collection) => collection.role === COUCHE_DES_COMPOSANTS)?.modes.map((mode) => mode.nom) ?? [];
  const preparation = preparationDuPlan(plan, { id: acces.identifiant(), creeLe: acces.maintenant(), source, modes });
  // Une question ouverte garde le plan à compléter, même sans variable : un emplacement d'instance qui attend une réponse (P31, 3.21) n'est pas « rien à préparer ».
  if (!preparation) return rendre(plan, plan.variables.length === 0 && plan.questions.length === 0 ? 'rien-a-preparer' : 'questions-ouvertes', detail());
  // Les réponses de nom renomment les calques avant le rangement : le token créé et le calque portent alors le même élément.
  const renommages = plan.renommages ?? [];
  if (renommages.length === 0) {
    if (!await rangerUnePreparation(stockageDe(contexte), preparation)) return rendre(plan, 'rangement-impossible', detail());
    await envoyerLesPreparations(contexte, preparation.id);
    return;
  }
  const place = await prendreLaPlaceDUneEcriture(analyse);
  if ('occupe' in place) return rendre(plan, 'occupe', detail());
  let ecrit = false;
  try {
    let bilan: RenommagesDePreparation;
    try {
      const lot = await acces.renommer(renommages);
      ecrit = lot.ecrites.length > 0 || lot.peutAvoirEcrit === true;
      const motifs = new Map(lot.sautees.map(({ id, motif }) => [id, motif as string]));
      bilan = {
        calques: lot.calques ?? 0,
        sautes: renommages.filter(({ id }) => motifs.has(id)).map((correction) => ({ avant: correction.avant ?? '', apres: correction.apres.nom, motif: motifs.get(correction.id)! })),
      };
    } catch {
      // Le lot a pu écrire avant de lever : l'analyse se périme, et la reprise relit le fichier.
      ecrit = true;
      bilan = { calques: 0, sautes: renommages.map((correction) => ({ avant: correction.avant ?? '', apres: correction.apres.nom, motif: 'erreur' })) };
    }
    // Les calques sont déjà renommés : le refus le dit, sinon le designer croit que rien n'a eu lieu et ne défait pas ces renommages.
    if (!await rangerUnePreparation(stockageDe(contexte), preparation)) return rendre(plan, 'rangement-impossible', { ...detail(), renommages: bilan });
    await envoyerLesPreparations(contexte, preparation.id, bilan);
  } finally {
    place.liberer();
    if (ecrit) perimerApresUneEcriture(contexte);
  }
}

async function lireUnTexte(texte: string, contexte: Contexte): Promise<void> {
  const lue = lireLeTexte(texte);
  if (!lue.lue) {
    contexte.envoyer({ type: 'texte-refuse', motif: lue.motif, ...(lue.champ === undefined ? {} : { champ: lue.champ }) });
    return;
  }
  if (!await rangerUnePreparation(stockageDe(contexte), lue.preparation)) {
    contexte.envoyer({ type: 'texte-refuse', motif: 'rangement-impossible' });
    return;
  }
  await envoyerLesPreparations(contexte, lue.preparation.id);
  const regles = reglesRecuesDeLaPreparation(lue.preparation);
  if (regles.length > 0) contexte.envoyer({ type: 'regles-recues', regles });
}

async function creer(demande: Extract<DemandeDePreparation, { type: 'creer-variables' }>, acces: Acces, contexte: Contexte): Promise<void> {
  const rendre = (resume: Partial<Extract<MessageDePreparation, { type: 'variables-creees' }>>): void => contexte.envoyer({
    type: 'variables-creees', preparation: demande.preparation, creees: 0, gardees: 0, sautees: 0, remplacees: 0, divergentes: [], echecs: [], journal: true, refus: null, collections: [], ...resume,
  });
  const preparation = await trouverUnePreparation(stockageDe(contexte), demande.preparation);
  if (!preparation) return rendre({ refus: 'introuvable' });
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'preparation', generation: 0 });
  if ('occupe' in place) return rendre({ refus: 'occupe' });
  let ecrit = false;
  try {
    let resultat: ResultatDeCreation;
    try {
      resultat = await acces.creer(preparation, { collection: demande.collection, reponses: demande.reponses });
    } catch {
      // Le lot a pu écrire avant de lever : l'analyse se périme, et la reprise relit le fichier.
      ecrit = true;
      rendre({ sautees: preparation.variables.length, refus: 'lecture' });
      return;
    }
    ecrit = resultat.creees + resultat.remplacees > 0;
    if (resultat.refus === null) await rangerLesEtatsDePreparation(stockageDe(contexte), preparation, resultat.etats);
    rendre({
      creees: resultat.creees, gardees: resultat.gardees, sautees: resultat.sautees, remplacees: resultat.remplacees,
      divergentes: resultat.divergentes, echecs: resultat.echecs, journal: resultat.journal, refus: resultat.refus, collections: resultat.collections,
    });
    await envoyerLesPreparations(contexte);
  } finally {
    place.liberer();
    if (ecrit) perimerApresUneEcriture(contexte);
  }
}

async function lier(demande: Extract<DemandeDePreparation, { type: 'lier-preparation' }>, acces: Acces, contexte: Contexte): Promise<void> {
  const { analyse, preparation: id } = demande;
  const rendre = (refus: MessageLiaisons['refus'], liaisons?: ReturnType<typeof liaisonsDeLaPreparation>): void => contexte.envoyer({
    type: 'liaisons-preparees', analyse, preparation: id, corrections: liaisons?.corrections ?? [], enAttente: liaisons?.enAttente ?? [], ecartees: liaisons?.ecartees ?? 0,
    ...(liaisons ? { couverture: liaisons.couverture } : {}), refus,
  });
  const preparation = await trouverUnePreparation(stockageDe(contexte), id);
  if (!preparation) return rendre('introuvable');
  const releve = correctionsDeLAnalyse(analyse) === null ? null : releveDeLAnalyse(analyse);
  if (!releve) return rendre('analyse-perimee');
  if (preparation.source.jeu.cle !== analyse.sujet) return rendre('autre-composant');
  if (!documentEnUcmComplet(contexte.figma.root)) return rendre('hors-ucm');
  let publiees: ReadonlyMap<string, readonly string[]> | null;
  try { publiees = await acces.publiees(contexte); } catch { publiees = null; }
  if (correctionsDeLAnalyse(analyse) === null) return rendre('analyse-perimee');
  if (!publiees) return rendre('library-illisible');
  const liaisons = liaisonsDeLaPreparation(preparation, releve, publiees);
  for (const correction of liaisons.corrections) fixerUneCorrection(analyse, correction.id, correction);
  rendre(null, liaisons);
}

/** Le traitement du domaine sur des accès donnés. */
export function traiterAvec(acces: Acces): Traiter<DemandeDePreparation> {
  return async (demande, contexte) => {
    switch (demande.type) {
      case 'preparer':
        await preparer(demande, acces, contexte);
        return;
      case 'lire-preparations':
        await envoyerLesPreparations(contexte);
        return;
      case 'lire-texte':
        await lireUnTexte(demande.texte, contexte);
        return;
      case 'creer-variables':
        await creer(demande, acces, contexte);
        return;
      case 'abandonner-preparation':
        await retirerUnePreparation(stockageDe(contexte), demande.preparation);
        await envoyerLesPreparations(contexte);
        return;
      case 'copier-preparation': {
        const preparation = await trouverUnePreparation(stockageDe(contexte), demande.preparation);
        if (preparation) contexte.envoyer({ type: 'preparation-texte', preparation: preparation.id, texte: texteDeLaPreparation(preparation) });
        else await envoyerLesPreparations(contexte);
        return;
      }
      case 'lier-preparation':
        await lier(demande, acces, contexte);
        return;
    }
  };
}

export const traiter = traiterAvec(ACCES_DE_FIGMA);
