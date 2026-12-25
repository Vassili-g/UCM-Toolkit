/** Compare les segments des variables aux registres de leur position dans la grammaire UCM. */
import { FORMES_DES_CHEMINS, type Collection, type ContexteDuChemin } from '../referentiel/architecture.js';
import { reconnaitreLeChemin } from '../referentiel/grammaire.js';
import { assembler, decouperSegment, motsAvecCasse } from '../referentiel/ecriture-des-mots.js';
import { formeReconnue, termeReconnu } from '../referentiel/reconnaissance.js';
import { commencerLexique } from '../referentiel/lexique.js';
import type { VocabulaireDuFichier } from '../referentiel/harmonisation.js';
import { indexerVocabulaire } from '../referentiel/vocabulaire-du-fichier.js';
import { detecterLesQuestions } from '../referentiel/questions.js';
import { REGISTRE_COTES, REGISTRES } from '../referentiel/vocabulaire.js';
import { cheminDansLaCollection, collectionParCle, type CatalogueDeReference } from './catalogue.js';
import type { Constat, Correction } from './constat.js';
import { estDistante } from './remplacantDAlias.js';
import { estLaFamilleCouleur, estLaFamilleTaille, termeValideALaPosition } from './nommage.js';
import { modeDuThemeReconnu } from '../referentiel/theme.js';

/** Remplace un segment sans changer les autres segments ni leur casse. */
function ecrireLeTerme(segment: string, terme: string): string {
  const casse = segment === segment.toUpperCase() ? 'inchangee' : /^\p{Lu}/u.test(segment)
    ? /\p{Ll}\p{Lu}/u.test(segment) ? 'PascalCase' : 'initiale' : /\p{Ll}\p{Lu}/u.test(segment) ? 'camelCase' : 'minuscules';
  if (segment === segment.toUpperCase()) return terme.toUpperCase();
  const separateur = segment.includes('_') ? 'tiret-bas' : /\s/u.test(segment) ? 'espace' : /\p{Ll}\p{Lu}/u.test(segment) ? 'camelCase' : 'tiret';
  return assembler(segment, motsAvecCasse(decouperSegment(terme), casse), separateur);
}

/** Les côtés déjà écrits se gardent ; un scope ne choisit pas un côté absent du nom. */
function admisParLesScopes(terme: string, segment: string, scopes: readonly string[]): boolean {
  const familles: Readonly<Record<string, readonly string[]>> = {
    STROKE_FLOAT: ['stroke-weight'], CORNER_RADIUS: ['radius'], GAP: ['gap', 'padding'], WIDTH_HEIGHT: ['width', 'height', 'icon-size'],
  };
  const cote = REGISTRE_COTES.termes.find(({ id }) => formeReconnue(segment).endsWith(`-${id}`))?.id;
  const coteDuTerme = REGISTRE_COTES.termes.find(({ id }) => terme.endsWith(`-${id}`))?.id;
  if (coteDuTerme !== cote) return false;
  if (scopes.length === 0 || scopes.some((scope) => !familles[scope])) return true;
  return scopes.some((scope) => familles[scope].some((base) => terme === `${base}${cote ? `-${cote}` : ''}`));
}

/** Un fichier sans règle de vocabulaire, ou dont le lecteur ne les connaît pas (`tokens.json`). */
const SANS_REGLE: VocabulaireDuFichier = { personnalises: [], ecartsUcm: [] };

const memesMots = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((mot, rang) => mot.toLowerCase() === b[rang].toLowerCase());

/** Vrai quand un terme personnalisé du fichier décide de l'écriture du segment : il le garde ou Nomenclature le remplace. */
function decideParLeFichier(segment: string, { personnalises }: VocabulaireDuFichier): boolean {
  if (personnalises.length === 0) return false;
  const mots = decouperSegment(segment);
  return personnalises.some(({ terme, remplace }) => memesMots(terme, mots) || remplace.some((source) => memesMots(source, mots)));
}

function motsDejaQuestionnes(catalogue: CatalogueDeReference, vocabulaire: VocabulaireDuFichier): Set<string> {
  const preparation = commencerLexique();
  preparation.ajouter(catalogue.variables.filter(({ distante, etat }) => !distante && etat === 'presente').map(({ cle, nom, collection }) => ({
    id: cle, nom, portee: collection, categorie: 'variables' as const,
  })));
  const calcul = preparation.terminer();
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  const index = indexerVocabulaire(vocabulaire).index;
  return new Set(detecterLesQuestions(etape.value, index, { distincts: [], plusTard: [], voulus: [], collectionsGardees: [] }, { seuil: 0, maximum: Infinity })
    .questions.flatMap((question) => question.type === 'ecriture-du-terme' ? [question.terme.mot] : []));
}

function nomsCandidats(collection: Collection, segments: readonly string[], rang: number, contexte: ContexteDuChemin, ecartes: ReadonlySet<string>): { termes: string[]; tolere: boolean } {
  const lecture = reconnaitreLeChemin(collection, segments, contexte);
  if (!lecture.conforme && lecture.raison === 'ambigu') return { termes: [], tolere: false };
  const registres = [...new Set(FORMES_DES_CHEMINS[collection].flatMap(({ positions }) => positions.map(({ registre }) => registre)))];
  const connu = lecture.conforme ? lecture.segments[rang] : undefined;
  if (connu && !connu.terme) return { termes: [], tolere: false };
  // Le terme validé dépend de la position : un dossier écrit une taille en toutes lettres (`Large`), le dernier segment par son identifiant (`lg`).
  const termeConnu = connu?.terme ? registres.find(({ id }) => id === connu.registre)?.termes.find(({ id }) => id === connu.terme) : undefined;
  if (termeConnu && segments[rang].toLowerCase() === termeValideALaPosition(termeConnu, segments, rang).toLowerCase()) return { termes: [], tolere: false };
  // Un chemin que la grammaire ne lit pas ne se devine pas (aucune supposition de mapping) : un dossier avant la famille d'un token de
  // composant est un groupe ou une valeur de variant (`StressTest/Info/Base/Color/border`), et un terme d'un autre registre (`Info`) n'est
  // pas un mot inconnu.
  if (!connu && collection === 'components' && segments.slice(rang + 1).some((suivant) => estLaFamilleCouleur(suivant) || estLaFamilleTaille(suivant))) return { termes: [], tolere: false };
  const reconnuDansLaCollection = registres.some((registre) => termeReconnu(registre, segments[rang]));
  if (!reconnuDansLaCollection && REGISTRES.some((registre) => termeReconnu(registre, segments[rang]))) return { termes: [], tolere: false };
  const toleres: string[] = [];
  const inconnus: string[] = [];
  for (const registre of registres) {
    if (connu && connu.registre !== registre.id) continue;
    const terme = termeReconnu(registre, segments[rang]);
    // Une écriture seulement lue (`base`) n'est pas une forme à renommer ; un terme connu d'un registre n'est pas un mot inconnu d'un autre.
    if ((connu?.terme || reconnuDansLaCollection) && !terme) continue;
    for (const candidat of terme ? [terme] : registre.extensible ? [] : registre.termes) {
      if (ecartes.has(candidat.id.toLowerCase())) continue;
      const valide = termeValideALaPosition(candidat, segments, rang);
      const essai = segments.map((segment, i) => i === rang ? valide : segment);
      const reconnu = reconnaitreLeChemin(collection, essai, contexte);
      if (!reconnu.conforme || reconnu.segments[rang].registre !== registre.id || valide.toLowerCase() === segments[rang].toLowerCase()) continue;
      (terme ? toleres : inconnus).push(valide);
    }
  }
  return { termes: [...new Set(toleres.length ? toleres : inconnus)], tolere: toleres.length > 0 };
}

/**
 * Les variables distantes restent signalées sans proposition ; les fautes et mots collés restent à Nomenclature. `vocabulaire` porte les
 * règles du fichier : un terme UCM écarté n'est jamais proposé, et un segment qu'un terme personnalisé décide reste à Nomenclature.
 */
export function controlerLeVocabulaireDuCatalogue(catalogue: CatalogueDeReference, vocabulaire: VocabulaireDuFichier = SANS_REGLE): Constat[] {
  const ecartes = new Set(vocabulaire.ecartsUcm.map((id) => id.toLowerCase()));
  const constats: Constat[] = [];
  let questionnes: Set<string> | undefined;
  for (const variable of catalogue.variables) {
    const collection = collectionParCle(catalogue, variable.collection);
    if (variable.etat !== 'presente' || !collection?.role || collection.etat !== 'lue') continue;
    const segments = cheminDansLaCollection(variable, catalogue);
    const contexte: ContexteDuChemin = { themes: collection.modes.some(({ nom }) => modeDuThemeReconnu(nom) !== undefined) ? 'modes' : 'chemin' };
    for (const [rang, segment] of segments.entries()) {
      const { termes, tolere } = nomsCandidats(collection.role, segments, rang, contexte, ecartes);
      if (termes.length === 0 || decideParLeFichier(segment, vocabulaire)) continue;
      if (!tolere) {
        questionnes ??= motsDejaQuestionnes(catalogue, vocabulaire);
        const mots = questionnes;
        if ([formeReconnue(segment), ...decouperSegment(segment).map((mot) => mot.toLowerCase())].some((mot) => mots.has(mot))) continue;
      }
      const candidats = termes.filter((terme) => tolere || admisParLesScopes(terme, segment, variable.scopes ?? []));
      const noms = candidats.map((terme) => {
        const morceaux = variable.nom.split('/');
        morceaux[morceaux.length - segments.length + rang] = ecrireLeTerme(segment, terme);
        return morceaux.join('/');
      });
      const id = `C94:${variable.cle}:${rang}`;
      if (noms.length === 1 && noms[0] === variable.nom) continue;
      const constat: Constat = { id, code: 'C94', famille: 'tokens', type: noms.length === 1 ? 'corriger' : 'verifier', variants: [], layers: [],
        faits: { genre: 'vocabulaire-du-nom', cle: variable.cle, variable: variable.nom, segment, admis: termes.join(', '), rang: variable.nom.split('/').length - segments.length + rang } };
      if (!estDistante(catalogue, variable) && noms.length === 1) constat.correction = correctionDuNom(constat, noms[0]);
      else if (!estDistante(catalogue, variable) && noms.length > 1) constat.question = { id, candidats: noms.map((nom) => ({ nom })) };
      constats.push(constat);
    }
  }
  return constats;
}

/** Produit un renommage seulement pour une réponse que la question proposait. */
export function corrigerLaQuestionDeNom(constat: Constat, nom: string): Correction | undefined {
  return constat.faits.genre === 'vocabulaire-du-nom' && constat.question?.candidats.some((candidat) => candidat.nom === nom) ? correctionDuNom(constat, nom) : undefined;
}

/** C82 garde la question d'un rôle proche ; C94 ne répète pas le même segment de la même variable. */
export function sansLesNomsDejaJuges(constats: readonly Constat[], integrite: readonly Constat[]): Constat[] {
  const roles = integrite.filter(({ code, faits }) => code === 'C82' && faits.genre === 'variable-inconnue');
  return constats.filter((constat) => constat.code !== 'C94' || !roles.some((role) => role.faits.variable === constat.faits.variable
    && role.question?.candidats.some(({ nom }) => nom.split('/')[Number(constat.faits.rang)] !== constat.faits.segment)));
}

function correctionDuNom(constat: Constat, nom: string): Correction {
  const avant = String(constat.faits.variable);
  return { id: constat.id, sorte: 'variable', cible: { variable: String(constat.faits.cle) }, avant, apres: { nom },
    aRelire: { avant, regle: 'Le segment emploie le terme validé du registre de sa position.' } };
}
