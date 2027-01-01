/**
 * Déposer un artefact UCM dans le dépôt d'une forge : où l'écrire, s'il a
 * changé, s'il entre en collision, et le corps de la demande qui le porte. Le
 * transport appartient à l'adaptateur de la forge (`forges/`).
 */
import type { PointGardeDansLaDemande } from './pointsGardes';
import {
  CONFIGURATION_PAR_DEFAUT,
  EXTENSION_ID_TOKENS,
  NOM_CONFIGURATION,
  comparerIdentiteDeContrat,
  configurationDepuisJson,
  etatDuFormatDeTokens,
  identiteDeContrat,
  jsonSansBom,
  versionDeContrat,
} from '@ucm-kit/core/format';

import {
  cheminDeReference,
  causeDeLaCollection,
  gestesDesCollections,
  referencesNonExportees,
  collecterReferences,
  indexerTokensDtcg,
  referencesAbsentes,
  sansEchantillon,
} from '@ucm-kit/core/lecteurs/navigateur';

import type { ReglageDeSortie } from '@ucm-kit/core/lecteurs/navigateur';

import { TEXTES } from './ui/textes';
import { catalogueDepuisTokens } from '@ucm-kit/core/controles';
import { executerAuPlus } from 'ucm-plugin-socle/src/composant/analyse/limiteur';
import { texteDuType } from 'ucm-plugin-socle/src/ui/Alerte';

import { utf8ByteLength } from './base64';
import { causeDeLErreur } from './connexion';
import type { CauseConnexion } from './connexion';
import { dateDeCreation, ErreurDeDescription, ErreurDeForge } from './forges/forge';
import type { DemandeOuverte, Forge, VersionDeFichier, VersionPubliee } from './forges/forge';
import type { ObjetDeRefus } from './messages';
import {
  REGLAGE_DU_PLUGIN_PAR_DEFAUT, calculerLesSorties, cheminsProduits, estCandidat, reglageEffectif,
} from './tokens/sorties';
import type { FichierDeSortieEtat, FichierExistant, ReglageDuPlugin, SortiesDuDepot } from './tokens/sorties';

export type ArtifactKind = 'component' | 'tokens';

export type RepositoryArtifact = {
  kind: ArtifactKind;
  filename: string;
  content: string;
  /** Ce que l'export n'a pas pu décrire, rédigé pour le designer. */
  warnings: string[];
  pointsGardes?: readonly PointGardeDansLaDemande[];
};

/**
 * Résultat d'une publication. Pour un contenu inchangé, `ou` distingue la
 * branche de base d'une demande ouverte et `pullRequestUrl` mène à cette demande.
 */
export type PublishResult =
  | {
    status: 'unchanged';
    path: string;
    source: LayoutSource;
    ou: string;
    pullRequestUrl: string | null;
    /** Date de la source identique (M3) : celle de sa demande ou de son commit, `null` sans date connue. */
    creeeLe: string | null;
    /** Les chemins que la sortie produit, ou absent sans sortie réglée : le sandbox les range avec le dernier envoi. */
    sortis?: string[];
  }
  | { status: 'created'; path: string; branch: string; pullRequestUrl: string; source: LayoutSource; creeeLe: string | null; sortis?: string[] };

/** Qui a décidé où l'artefact s'écrit : le repository, ou les défauts du kit. */
export type LayoutSource = typeof NOM_CONFIGURATION | 'les valeurs par défaut';

/**
 * Emplacements effectifs ; `tokens` est un chemin de fichier, jamais un dossier.
 *
 * Les deux sont toujours renseignés : un champ absent de la configuration
 * prend son défaut, et un champ écrit mais vide fait refuser le fichier
 * entier. Aucun export ne peut donc plus être sans destination.
 */
export type RepositoryLayout = {
  components: string;
  tokens: string;
  /** Les axes de modes que `ucm.config.json` déclare, absents quand il n'en déclare pas. */
  modes?: Record<string, string>;
  /** Les sorties que `ucm.config.json` déclare, absentes quand il n'en déclare pas. */
  sorties?: ReglageDeSortie[];
  source: LayoutSource;
};

/**
 * Neutralise la seule donnée volatile d'un artefact : `meta.exportedAt`,
 * régénérée à chaque export. Sans cela, deux exports identiques côté design
 * différeraient toujours par leur horodatage et l'invariant
 * « aucun changement = aucune PR » ne tiendrait jamais pour un contrat.
 */
function withoutExportTimestamp(content: string): string {
  try {
    const parsed = jsonSansBom(content) as { meta?: { exportedAt?: unknown } };
    if (parsed && typeof parsed === 'object' && parsed.meta && typeof parsed.meta === 'object') {
      delete parsed.meta.exportedAt;
    }
    return JSON.stringify(parsed);
  } catch {
    return content; // Contenu non JSON : comparé tel quel.
  }
}

/** Compare les artefacts sans fin de ligne du repo ni horodatage d'export. */
function sameContent(left: string, right: string): boolean {
  const normalize = (value: string) => withoutExportTimestamp(value.replace(/\r\n/g, '\n').trimEnd());
  return normalize(left) === normalize(right);
}

/**
 * Génère le nom de branche déterministe demandé par la spécification.
 * Le type d'artefact et les secondes évitent la collision du flux courant :
 * exporter le contrat puis les tokens dans la même minute.
 */
export function exportBranchName(kind: ArtifactKind, date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const day = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `${prefixeDeBranche(kind)}${day}-${time}`;
}

/**
 * Le préfixe que porte toute branche d'export, et la seule chose qui permette
 * de les reconnaître après coup.
 *
 * Il est extrait parce qu'un second lecteur en dépend : la détection de
 * collision doit retrouver les exports encore en vol (voir
 * `exportsEnVol`). Deux écritures du même préfixe
 * dériveraient, et la dérive serait muette : la recherche ne trouverait
 * simplement plus rien, ce qui se lit exactement comme « aucune collision ».
 */
function prefixeDeBranche(kind: ArtifactKind): string {
  return `ucm-exporter/export-${kind}-`;
}

const DEBUT_DU_TITRE = 'UCM Exporter: export ';
/** Le titre que les demandes portaient avant le renommage : leur branche garde le même préfixe, et elles restent ouvertes. */
const ANCIEN_DEBUT_DU_TITRE = 'UCM Contract Exporter: export ';

/** Ce que GitLab pose devant le titre d'une demande passée en brouillon : « Draft: », « [Draft] », « (Draft) ». */
const MARQUE_DE_BROUILLON = /^\s*(?:draft:|\[draft\]|\(draft\))\s*/i;

/**
 * Le fichier qu'un titre d'export nomme, sous le titre actuel ou l'ancien ; `null` pour un titre qui n'est pas celui d'un export.
 * La marque de brouillon posée par la forge ne change pas le fichier nommé.
 */
function fichierDuTitre(titre: string | undefined): string | null {
  if (titre === undefined) return null;
  let sansMarque = titre;
  while (MARQUE_DE_BROUILLON.test(sansMarque)) sansMarque = sansMarque.replace(MARQUE_DE_BROUILLON, '');
  for (const debut of [DEBUT_DU_TITRE, ANCIEN_DEBUT_DU_TITRE]) {
    if (sansMarque.indexOf(debut) === 0) return sansMarque.slice(debut.length);
  }
  return null;
}

/** Le titre de la demande qui dépose ce fichier. `exportsEnVol` le relit : il dit quel fichier une demande écrit. */
const titreDeLExport = (fichier: string): string => `${DEBUT_DU_TITRE}${fichier}`;

/**
 * Où écrire, demandé au repository lui-même.
 *
 * **L'endroit vient du repository, ou des défauts que la CI applique aussi.**
 * Le plugin portait deux chemins de repli, rangés sur le poste du designer.
 * Ils ne servaient que face à un repository sans `ucm.config.json`, et c'est
 * exactement là que `ucm check` applique `CONFIGURATION_PAR_DEFAUT` : ils ne
 * pouvaient donc que déposer l'export à un endroit que le contrôle ne regarde
 * pas, la pull request s'ouvrant sur un rapport qui ne trouve aucun contrat
 * nouveau.
 *
 * **Un `ucm.config.json` présent et mal formé refuse l'export.** Retomber en
 * silence sur les défauts écrirait le contrat ailleurs que là où son
 * propriétaire l'a demandé, et le silence est précisément ce qui rend le défaut
 * incompréhensible. C'est la même doctrine que côté CI : le fichier absent est
 * le cas nominal, le fichier fautif est une erreur.
 */
export async function repositoryLayout(forge: Forge): Promise<RepositoryLayout> {
  const fichier = await forge.lireFichier(NOM_CONFIGURATION);
  if (!fichier) {
    return {
      components: CONFIGURATION_PAR_DEFAUT.components,
      tokens: CONFIGURATION_PAR_DEFAUT.tokens,
      source: 'les valeurs par défaut',
    };
  }

  let brut: unknown;
  try {
    // Un BOM en tête ferait échouer JSON.parse, et l'éditeur qui l'a écrit ne
    // le montre pas.
    brut = jsonSansBom(fichier.contenu);
  } catch {
    throw new ErreurDeDescription(
      `${NOM_CONFIGURATION} du dépôt n'est pas du JSON valide : impossible de savoir où écrire cet export. Un développeur doit corriger ce fichier.`,
    );
  }

  const { configuration, erreur } = configurationDepuisJson(brut);
  if (erreur) throw new ErreurDeDescription(`${erreur} Un développeur doit corriger ce fichier.`);

  return {
    components: configuration.components,
    tokens: configuration.tokens,
    ...(configuration.modes ? { modes: configuration.modes } : {}),
    ...(configuration.sorties ? { sorties: configuration.sorties } : {}),
    source: NOM_CONFIGURATION,
  };
}

/** Déduit le path repo sans demander de saisie par composant. */
export function artifactPath(
  artifact: RepositoryArtifact,
  layout: RepositoryLayout,
): string {
  if (artifact.kind === 'tokens') return layout.tokens;
  const componentName = artifact.filename.replace(/\.contract\.json$/i, '');
  return `${layout.components}/${componentName}/${artifact.filename}`;
}

/** L'artefact analysé, ou `null` s'il n'est pas du JSON : une ligne de couverture ne lève pas. */
function lireArtefact(artifact: RepositoryArtifact): unknown {
  try {
    return JSON.parse(artifact.content);
  } catch {
    return null;
  }
}

/**
 * La version du format que porte `tokens.json`, lue dans le fichier déposé par
 * la même lecture que le contrôle du repository, jamais dans
 * `TOKENS_FORMAT_VERSION`. Une marque illisible annonce le refus que ce
 * contrôle rendra.
 */
function ligneDeFormatDeTokens(artifact: RepositoryArtifact): string {
  const format = etatDuFormatDeTokens(lireArtefact(artifact));
  if (format.etat === 'origine') {
    return 'Version du format de tokens : absente du fichier, qui est dans la forme d’origine.';
  }
  if (format.etat === 'invalide') {
    return 'Version du format de tokens : illisible. Le contrôle du dépôt refusera ce fichier.';
  }
  return `Version du format de tokens : \`${format.version}\``;
}

/**
 * Identité annoncée en tête de la demande. La version est lue dans l'artefact,
 * jamais dans la constante du plugin ; l'origine emploie l'URL disponible ou, à
 * défaut, `fileName` et `nodeId`. Les intitulés passent par
 * `sansLienAutomatique`. `tokens.json`, qui n'est ni un contrat ni un
 * composant, n'annonce que sa version du format de tokens.
 */
function lignesDIdentite(artifact: RepositoryArtifact, forge: Forge): string[] {
  if (artifact.kind === 'tokens') return [ligneDeFormatDeTokens(artifact)];
  if (artifact.kind !== 'component') return [];

  // Un artefact illisible n'a ni version ni origine : le dire est exactement ce
  // que les deux branches ci-dessous écrivent.
  const contrat = lireArtefact(artifact);

  const version = versionDeContrat(contrat);
  const origine = identiteDeContrat(contrat);
  const lignes = [
    version === null
      ? 'Schéma de contrat : absent du fichier — le contrôle du dépôt refusera ce contrat.'
      : `Schéma de contrat : \`${version}\``,
  ];

  // `nodeId` est ce qui retrouve le composant ; sans lui, la ligne ne
  // tracerait rien et se contenterait d'occuper la page.
  if (origine.nodeId === null) return lignes;

  const nom = origine.nom === null ? 'Composant' : `« ${forge.sansLienAutomatique(origine.nom)} »`;
  const designation = origine.url === null ? nom : `[${nom}](${origine.url})`;
  const fichier = origine.fileName === null
    ? ''
    : `fichier « ${forge.sansLienAutomatique(origine.fileName)} », `;
  lignes.push(`Composant Figma : ${designation} — ${fichier}nœud \`${origine.nodeId}\``);
  return lignes;
}

/** Garde les éléments qui tiennent dans `place` octets (`separateur` octets par élément) et compte les autres dans un dernier élément. */
function bornerLaListe(elements: readonly string[], place: number, separateur: number, puce = ''): string[] {
  const gardes: string[] = [];
  for (const element of elements) {
    if (utf8ByteLength(element) + separateur > place) break;
    gardes.push(element);
    place -= utf8ByteLength(element) + separateur;
  }
  const omis = elements.length - gardes.length;
  if (omis > 0) gardes.push(`${puce}et ${omis} autre${omis === 1 ? '' : 's'}`);
  return gardes;
}

/**
 * Ce que la demande de tokens dit en plus de l'identité du fichier : les collections que le choix exclut (`com.ucm.selection`),
 * et, quand la publication précédente n'avait aucun `com.ucm.id`, que chaque feuille du fichier change.
 */
function lignesDesTokens(artifact: RepositoryArtifact, forge: Forge, ajouteLesIdentifiants: boolean, sorties: SortiesDeLaDemande | null): string[] {
  const lignes: string[] = [];
  // La lecture de `com.ucm.selection` est celle du kit : collections et libraries décochées.
  const toutes = collectionsExclues([artifact.content]).map((prefixe) => `\`${forge.sansLienAutomatique(prefixe)}\``);
  // La liste est bornée : le corps doit rester sous la limite de la forge (SPEC.md, « Le corps s'arrête avant la limite de la forge »).
  const exclues = bornerLaListe(toutes, 8_000, 2);
  if (exclues.length > 0) {
    lignes.push(`Collection${toutes.length === 1 ? ' exclue' : 's exclues'} de cet export : ${exclues.join(', ')}.`);
  }
  if (ajouteLesIdentifiants) {
    lignes.push('Cette publication ajoute `com.ucm.id` à chaque variable. Chaque feuille du fichier change.');
  }
  const touches = sorties?.fichiers.filter(({ etat }) => etat !== 'inchange') ?? [];
  if (sorties && touches.length > 0) {
    lignes.push('', TEXTES.sorties.corpsEntete(sorties.provenance),
      ...bornerLaListe(touches.map(({ chemin, etat }) => `- \`${chemin}\` : ${TEXTES.sorties.corpsEtat[etat]}`), 8_000, 1, '- '));
  }
  return lignes;
}

/** Le texte de `tokens.json` porte-t-il au moins un `com.ucm.id` ? Une publication précédente qui n'en porte aucun date d'avant les identifiants. */
function contientDesIdentifiants(contenu: string): boolean {
  try {
    return [...indexerTokensDtcg(jsonSansBom(contenu)).values()].some((feuille) => (feuille as { $extensions?: Record<string, unknown> }).$extensions?.[EXTENSION_ID_TOKENS] !== undefined);
  } catch {
    return false;
  }
}

/** Ce que le corps de la demande dit des fichiers de sortie : d'où vient le réglage, et les fichiers avec leur état. */
export type SortiesDeLaDemande = { provenance: SortiesDuDepot['provenance']; fichiers: readonly Pick<FichierDeSortieEtat, 'chemin' | 'etat'>[] };

/**
 * Corps de la demande ouverte pour un export.
 * L'en-tête porte l'identité de l'artefact ; la liste ne contient que les
 * diagnostics qui demandent un geste dans Figma. Les tokens y nomment aussi les collections exclues.
 * `ajouteLesIdentifiants` : la publication précédente existe et ne portait aucun `com.ucm.id`.
 */
export function corpsDeLaDemande(
  path: string,
  artifact: RepositoryArtifact,
  forge: Forge,
  ajouteLesIdentifiants = false,
  sorties: SortiesDeLaDemande | null = null,
): string {
  const gardes = artifact.pointsGardes ?? [];
  const phrasesGardees = new Set(gardes.map(({ phrase }) => phrase));
  const warnings = artifact.warnings.filter((phrase) => !phrasesGardees.has(phrase));
  const header = [
    'Export automatique depuis Figma.',
    '',
    `Fichier : \`${path}\``,
    ...lignesDIdentite(artifact, forge),
    ...(artifact.kind === 'tokens' ? lignesDesTokens(artifact, forge, ajouteLesIdentifiants, sorties) : []),
  ].join('\n');
  if (warnings.length === 0 && gardes.length === 0) {
    return [header, '', `Aucun avertissement d'export.`].join('\n');
  }

  const points = `${warnings.length} point${warnings.length === 1 ? '' : 's'}`;
  const debut = warnings.length === 0 ? [header] : [
    header,
    '',
    `## ${texteDuType('verifier', 'forge')} Points à vérifier avant d’utiliser cet export (${points})`,
    '',
    'Chaque point précise ce qui manque ou demande une correction :',
    '',
  ];
  const fin = warnings.length === 0 ? [] : [
    '',
    '### Action',
    '',
    'Corrigez chaque point dans Figma, puis relancez l’export.',
    '',
    'Ces avertissements ne bloquent pas automatiquement la fusion. Corrigez-les avant d’utiliser le contrat pour développer le composant.',
  ];
  const sectionDesGardes = gardes.length === 0 ? [] : [
    '',
    '## Validé par le designer',
    '',
    'Le designer a choisi de garder ces points tels quels dans Architect.',
    '',
  ];
  // Chaque section réserve la place de sa ligne qui compte les points omis.
  let reste = forge.termes.limiteDeCorps - (gardes.length ? 400 : 200) - utf8ByteLength([...debut, ...fin, ...sectionDesGardes].join('\n'));
  const lignes: string[] = [];
  for (const warning of warnings) {
    const ligne = `- ${forge.sansLienAutomatique(warning)}`;
    if (utf8ByteLength(ligne) + 1 > reste) break;
    lignes.push(ligne);
    reste -= utf8ByteLength(ligne) + 1;
  }
  const omis = warnings.length - lignes.length;
  if (omis > 0) {
    lignes.push(
      '',
      `${omis} autre${omis === 1 ? ' point ne tient' : 's points ne tiennent'} pas dans cette page : `
        + 'le compte rendu du plugin les liste tous après l’export.',
    );
  }
  let gardesAffiches = 0;
  for (const point of gardes) {
    const ligne = `- ${forge.sansLienAutomatique(`${point.titre} ${point.impact}`)}`;
    if (utf8ByteLength(ligne) + 1 > reste) break;
    sectionDesGardes.push(ligne);
    reste -= utf8ByteLength(ligne) + 1;
    gardesAffiches += 1;
  }
  const gardesOmis = gardes.length - gardesAffiches;
  if (gardesOmis > 0) sectionDesGardes.push('', `${gardesOmis} point${gardesOmis === 1 ? ' gardé ne tient' : 's gardés ne tiennent'} pas dans cette page.`);
  // « Action » suit les points qu'elle demande de corriger : les points validés viennent après elle.
  return [...debut, ...lignes, ...fin, ...sectionDesGardes].join('\n');
}

/** Ce qu'un test de connexion apprend : une cause, et ce que le dépôt dit de lui-même. */
export type DiagnosticConnexion = {
  cause: CauseConnexion;
  statut?: number | null;
  detail?: string;
  /** La branche de base que la forge ne trouve pas, pour la cause `branche-introuvable`. */
  branche?: string;
  layout: RepositoryLayout | null;
};

/**
 * Test automatique de connexion demandé à l'ouverture et après sauvegarde.
 *
 * Il rend une cause, pas un booléen. L'ancienne version avalait l'erreur
 * et rendait `false` : le statut HTTP que `ErreurDeForge` porte déjà se
 * perdait au retour, si bien qu'un jeton refusé, un droit manquant et une URL
 * fautive arrivaient à l'identique devant le designer, dont le geste diffère
 * pourtant dans les trois cas.
 */
export async function diagnostiquerConnexion(forge: Forge): Promise<DiagnosticConnexion> {
  try {
    await forge.testerDepot();
  } catch (error) {
    // Une erreur qui n'est pas une réponse de la forge ne dit rien du réseau ni
    // des droits : la nommer autrement serait attribuer une cause non établie.
    if (!(error instanceof ErreurDeForge)) return { cause: 'forge-indisponible', layout: null };
    return {
      cause: causeDeLErreur(error),
      statut: error.status,
      ...(error.brancheIntrouvable !== null ? { branche: error.brancheIntrouvable } : {}),
      layout: null,
    };
  }

  /*
   * Le repository répond ; on lui demande maintenant où il range ses fichiers.
   * Cette lecture n'avait lieu qu'à la publication, c'est-à-dire après
   * le travail : un `ucm.config.json` fautif refusait alors l'export, et le
   * designer l'apprenait une fois son composant analysé.
   */
  try {
    return { cause: 'connecte', layout: await repositoryLayout(forge) };
  } catch (error) {
    if (error instanceof ErreurDeDescription) {
      return { cause: 'depot-mal-decrit', detail: error.message, layout: null };
    }
    if (error instanceof ErreurDeForge) {
      return { cause: causeDeLErreur(error), statut: error.status, layout: null };
    }
    return { cause: 'forge-indisponible', layout: null };
  }
}

/**
 * Le refus de collision, écrit pour le designer qui vient de cliquer.
 *
 * **Pourquoi un refus et pas un avertissement.** L'identifiant nomme le
 * dossier et le fichier de contrat : deux composants Figma qui se projettent
 * sur le même identifiant écrivent au même chemin, et le second export écrase
 * le premier. La CI ne voit ensuite qu'un seul contrat, donc aucun doublon,
 * donc aucune erreur. Avertir en écrivant quand même laisserait passer
 * exactement la perte silencieuse que cette détection existe pour supprimer.
 *
 * Le message nomme les deux composants et le geste. Quand les deux contrats
 * disent leur fichier Figma, il nomme aussi ces fichiers : deux fichiers
 * proposent de changer de dépôt, un seul fichier demande de renommer. Un
 * contrat existant sans `fileName` garde le texte qui ne nomme que les
 * composants. Un refus qui dit seulement « collision » ne se corrige pas : le
 * designer ne sait pas quel autre composant est en cause, et ne peut pas aller
 * le chercher.
 *
 * `null` quand l'écriture est légitime.
 */
function refusDeCollision(
  existantBrut: string,
  candidatBrut: string,
  path: string,
  ou: string,
): string | null {
  let existant: unknown;
  let candidat: unknown;
  try {
    existant = jsonSansBom(existantBrut);
    candidat = JSON.parse(candidatBrut);
  } catch {
    // Un contrat illisible ne dit rien de son identité : c'est le cas
    // indécidable, traité plus bas comme tel plutôt qu'ignoré.
    existant = null;
    candidat = null;
  }

  const verdict = comparerIdentiteDeContrat(existant, candidat);
  if (verdict.verdict === 'meme') return null;

  const nomCandidat = verdict.nomCandidat ?? 'ce composant';
  if (verdict.verdict === 'indecidable') {
    return (
      `Un contrat occupe déjà \`${path}\` (${ou}), et il ne porte aucune identité Figma `
      + `lisible : impossible de distinguer un réexport de « ${nomCandidat} » d'une collision `
      + `avec un autre composant. Un développeur doit vérifier ce fichier avant que l'export `
      + `puisse l'écrire.`
    );
  }

  const nomExistant = verdict.nomExistant ?? 'un autre composant';
  const fichierExistant = identiteDeContrat(existant).fileName;
  const fichierCandidat = identiteDeContrat(candidat).fileName;
  if (fichierExistant !== null && fichierCandidat !== null) {
    if (fichierExistant === fichierCandidat) {
      return (
        `Le fichier « ${fichierCandidat} » porte deux composants avec le même identifiant : `
        + `« ${nomCandidat} » et « ${nomExistant} ». Cet export écraserait le contrat de `
        + `« ${nomExistant} » dans \`${path}\` (${ou}). Renommez l'un des deux composants `
        + `dans Figma, puis relancez l'export.`
      );
    }
    return (
      `« ${nomCandidat} » vient du fichier « ${fichierCandidat} », et le contrat `
      + `« ${nomExistant} » du dépôt vient du fichier « ${fichierExistant} ». Les deux `
      + `s'écrivent dans \`${path}\` : cet export écraserait le contrat existant (${ou}). `
      + `Choisissez un autre dépôt dans la configuration du plugin, ou renommez l'un des deux `
      + `composants dans Figma, puis relancez l'export.`
    );
  }
  return (
    `« ${nomExistant} » et « ${nomCandidat} » produisent le même identifiant : leurs deux `
    + `contrats s'écrivent dans \`${path}\`, et cet export écraserait celui de `
    + `« ${nomExistant} » (${ou}). Renommez l'un des deux composants dans Figma, puis `
    + `relancez l'export.`
  );
}

/**
 * Un artefact trouvé au chemin visé, ailleurs que sur la branche de base.
 *
 * `ou` est la phrase que les messages reprennent telle quelle : le refus de
 * collision comme le journal du plugin. Une seule écriture de l'endroit : deux
 * en donneraient deux versions, et celle que le designer lit ne serait plus
 * celle que le code a regardée.
 */
type ExportEnVol = { contenu: string; ou: string; url: string | null; branche: string; creeeLe: string | null };

/** Une forge limite les requêtes simultanées d'un même jeton : ce nombre reste loin de ce plafond. */
const LECTURES_SIMULTANEES = 6;

/**
 * Les exports du même artefact encore en vol, c'est-à-dire dans une demande
 * ouverte et pas encore fusionnée.
 * Ils ferment les collisions de contrats et les doublons avant fusion. Un seul
 * appel liste les demandes, puis seules les branches au préfixe d'export sont
 * lues ; un échec de lecture n'est jamais assimilé à une liste vide.
 *
 * La demande d'un autre composant part de la base et porte donc les contrats que la base avait : elle ne publie pas celui-ci. Son
 * titre nomme le fichier qu'elle écrit. Un titre réécrit à la main ne dit rien : un contenu égal à celui de la base passe alors pour hérité.
 */
async function exportsEnVol(forge: Forge, kind: ArtifactKind, path: string, base: string | null = null): Promise<ExportEnVol[]> {
  const prefixe = prefixeDeBranche(kind);
  const fichierAttendu = kind === 'component' ? path.slice(path.lastIndexOf('/') + 1) : null;
  const titreDUnExport = ({ titre }: DemandeOuverte): boolean => fichierDuTitre(titre) !== null;
  const demandes = (await forge.demandesOuvertes()).filter((demande) => demande.branche.indexOf(prefixe) === 0
    && (fichierAttendu === null || !titreDUnExport(demande) || fichierDuTitre(demande.titre) === fichierAttendu));
  // Les branches se lisent à plusieurs, et les exports gardent l'ordre des demandes : le premier jumeau trouvé est celui qui se cite.
  const { resultats } = await executerAuPlus(demandes, async (demande): Promise<ExportEnVol | null> => {
    const fichier = await forge.lireFichier(path, demande.branche);
    if (fichier && fichierAttendu !== null && !titreDUnExport(demande) && base !== null && sameContent(fichier.contenu, base)) return null;
    return fichier && {
      contenu: fichier.contenu,
      ou: `${forge.termes.demande} d'export ouverte, branche ${demande.branche}`,
      // L'URL n'est utile qu'au doublon, qui envoie le designer fusionner ce
      // qui est déjà déposé. Le refus de collision, lui, ne s'en sert pas :
      // le geste qu'il demande se fait dans Figma, pas sur la forge.
      url: demande.url,
      branche: demande.branche,
      creeeLe: demande.creeeLe,
    };
  }, { limite: LECTURES_SIMULTANEES });
  return resultats.filter((trouve): trouve is ExportEnVol => trouve !== null);
}

/**
 * Ce que le repository apprend avant toute écriture.
 * La même lecture est rejouée à la publication, car branche et demandes peuvent
 * avoir changé depuis le pré-vol ; deux implémentations de ce contrôle
 * divergeraient.
 */
export type LectureDuDepot = {
  layout: RepositoryLayout;
  path: string;
  /** Le fichier déjà présent sur la branche de base, s'il y en a un. */
  surLaBase: { contenu: string; version: VersionDeFichier } | null;
  /** Le même contenu, déjà déposé quelque part. Rien à publier alors. */
  jumeau: { ou: string; url: string | null; creeeLe: string | null; branche?: string } | null;
  /**
   * Le refus qui bloque la publication : une collision d'identité, ou, pour un
   * composant analysé avec ses tokens, des références absentes de la base et
   * de toute demande de tokens ouverte.
   */
  refus: string | null;
  /** Les fichiers que le refus nomme : le contrat en collision, ou les tokens du dépôt qui manquent de références. */
  objetsDuRefus: readonly ObjetDeRefus[];
  /** Où en sont les tokens du repository, pour un composant à publier ; `null` sinon. */
  tokens: EtatDesTokens | null;
  variablesAbsentes?: string[];
};

/**
 * `fusionnes` : toutes les références du contrat sont dans `tokens.json` sur la
 * base. `en-attente` : les manquantes sont dans une demande de tokens ouverte.
 * `absents` : pas de `tokens.json` sur la base, ni de demande de tokens ouverte.
 * Dans les deux derniers cas, le contrôle du repository refuse la demande d'un
 * composant tant que les tokens ne sont pas fusionnés.
 */
export type EtatDesTokens = 'fusionnes' | 'en-attente' | 'absents';

const MAX_REFERENCES_LISTEES = 10;

/** Les références du contrat absentes de ce `tokens.json`, ou `null` si l'un des deux n'est pas du JSON lisible. */
function absentesDeTokens(contrat: string, tokens: string): string[] | null {
  try {
    const citees = collecterReferences(sansEchantillon(jsonSansBom(contrat)));
    return referencesAbsentes(citees, indexerTokensDtcg(jsonSansBom(tokens)));
  } catch {
    return null;
  }
}

/**
 * Les collections que `com.ucm.selection` exclut de ces `tokens.json`. Le kit
 * possède la lecture de la sélection (`catalogueDepuisTokens`) ; un fichier
 * illisible n'en donne aucune.
 */
function collectionsExclues(contenus: string[]): string[] {
  const exclues = new Set<string>();
  for (const contenu of contenus) {
    try {
      for (const collection of catalogueDepuisTokens(jsonSansBom(contenu), 'libre').catalogue.exclusions?.collections ?? []) exclues.add(collection);
    } catch {
      // Un fichier illisible ne nomme aucune collection.
    }
  }
  return [...exclues];
}

function refusDeReferences(absentes: string[], exclues: string[], contrat: string): string {
  const tousLesChemins = absentes.map((reference) => cheminDeReference(reference) ?? reference);
  const collections = referencesNonExportees([{ manquants: tousLesChemins }], exclues);
  const noterChemin = (chemin: string) => `\`${chemin}\`${collections.has(chemin) ? ` (${causeDeLaCollection(collections.get(chemin)!)})` : ''}`;
  const manquantes = new Set(tousLesChemins);
  const dansUnStyle = new Set<string>();
  const styles: Array<{ genre: string; nom: string; chemins: string[] }> = [];
  const categories = new Set<string>();
  const contenu = jsonSansBom(contrat) as Pick<import('@ucm-kit/core/format').Contract, 'textStyles' | 'effectStyles'>;
  for (const [catalogue, champ, genre, categorie] of [
    [contenu.textStyles, 'tokens', 'style de texte', 'Textes'],
    [contenu.effectStyles, 'effects', "style d'effet", 'Ombres'],
  ] as const) {
    for (const style of Object.values(catalogue ?? {}) as Array<{ figmaName: string; tokens?: unknown; effects?: unknown }>) {
      const cheminsDuStyle = [...collecterReferences(style[champ])]
        .map((reference) => cheminDeReference(reference) ?? reference)
        // Une variable d'une collection exclue a sa cause et son geste : elle ne passe pas par Architect.
        .filter((chemin) => manquantes.has(chemin) && !collections.has(chemin));
      if (cheminsDuStyle.length === 0) continue;
      for (const chemin of cheminsDuStyle) dansUnStyle.add(chemin);
      categories.add(categorie);
      styles.push({ genre, nom: style.figmaName, chemins: cheminsDuStyle });
    }
  }
  const messagesDesStyles: string[] = [];
  if (styles.length > 0) {
    const autres = styles.length - 3;
    const liste = styles.slice(0, 3).map((style) => `${style.genre} « ${style.nom} » (${style.chemins.map(noterChemin).join(', ')})`).join(', ')
      + (autres > 0 ? `, et ${autres} autre${autres > 1 ? 's' : ''}` : '');
    const cible = styles.length === 1 ? 'le style' : 'les styles';
    const categorie = categories.size === 1 ? `catégorie ${[...categories][0]}` : 'catégories Textes et Ombres';
    const premier = styles[0];
    messagesDesStyles.push(
      styles.length === 1
        ? `Le ${premier.genre} « ${premier.nom} » utilise ${premier.chemins.length === 1 ? 'une variable absente' : 'des variables absentes'} du dépôt : ${premier.chemins.map(noterChemin).join(', ')}.`
        : `${styles.length} styles utilisent des variables absentes du dépôt : ${liste}.`,
      `Ouvrez UCM Architect sur le fichier du composant, en mode Tokens, ${categorie}.`,
      `Architect propose de relier ${cible} aux variables actuelles.`,
      "Relancez ensuite l'analyse.",
    );
  }
  const chemins = tousLesChemins.filter((chemin) => !dansUnStyle.has(chemin));
  const gestes = gestesDesCollections(collections);
  if (chemins.length === 0) return [...messagesDesStyles, gestes].filter(Boolean).join(' ');
  const notees = chemins.map(noterChemin);
  const listees = notees.slice(0, MAX_REFERENCES_LISTEES).join(', ');
  const reste = chemins.length - MAX_REFERENCES_LISTEES;
  const liste = reste > 0 ? `${listees}, et ${reste} autres` : listees;
  const autreAbsence = chemins.some((chemin) => !collections.has(chemin));
  const pluriel = chemins.length > 1;
  const debut = pluriel
    ? `Le composant utilise ${chemins.length} variables absentes des tokens du dépôt : ${liste}.`
    : `Le composant utilise 1 variable absente des tokens du dépôt : ${liste}.`;
  const ancien = pluriel
    ? "Si elles sont nouvelles, publiez d'abord les tokens. Sinon, remplacez-les par les variables actuelles dans Figma, puis relancez l'analyse."
    : "Si elle est nouvelle, publiez d'abord les tokens. Sinon, remplacez-la par une variable actuelle dans Figma, puis relancez l'analyse.";
  return [...messagesDesStyles, debut, gestes, autreAbsence || !gestes ? ancien : ''].filter(Boolean).join(' ');
}

/**
 * Compare les références du contrat aux tokens de la base, puis, si elles
 * manquent, à ceux des demandes de tokens ouvertes. Une demande n'est listée
 * que si la base ne suffit pas : le cas courant reste à un seul appel.
 */
async function etatDesTokens(
  forge: Forge,
  layout: RepositoryLayout,
  contrat: string,
): Promise<{ tokens: EtatDesTokens; refus: string | null; variablesAbsentes?: string[] }> {
  const base = await forge.lireFichier(layout.tokens);
  const manquantesDeLaBase = base ? absentesDeTokens(contrat, base.contenu) : null;
  if (base && manquantesDeLaBase?.length === 0) return { tokens: 'fusionnes', refus: null };
  // Un fichier illisible interdit la comparaison : l'état est celui d'avant.
  if (base && !manquantesDeLaBase) return { tokens: 'fusionnes', refus: null };

  const enVol = await exportsEnVol(forge, 'tokens', layout.tokens);
  if (enVol.length === 0) {
    if (!base) return { tokens: 'absents', refus: null };
    return { tokens: 'fusionnes', refus: refusDeReferences(manquantesDeLaBase ?? [], collectionsExclues(base ? [base.contenu] : []), contrat), variablesAbsentes: manquantesDeLaBase ?? [] };
  }

  // Sans base, tout ce que le contrat cite doit se trouver dans une demande.
  let restantes = manquantesDeLaBase ?? absentesDeTokens(contrat, '{}');
  const exclues = collectionsExclues([...(base ? [base.contenu] : []), ...enVol.map((demande) => demande.contenu)]);
  for (const demande of enVol) {
    const absentes = absentesDeTokens(contrat, demande.contenu);
    if (!absentes) return { tokens: 'en-attente', refus: null };
    restantes = (restantes ?? []).filter((reference) => absentes.includes(reference));
  }
  if (!restantes || restantes.length === 0) return { tokens: 'en-attente', refus: null };
  return { tokens: base ? 'fusionnes' : 'en-attente', refus: refusDeReferences(restantes, exclues, contrat), variablesAbsentes: restantes };
}

/**
 * Ce que la lecture du dépôt a trouvé : la disposition, le fichier de la base
 * et les exports en vol, du plus récent au plus ancien par date de création.
 * Seuls les tokens lisent aussi la dernière version de l'historique.
 */
export type DepotLu = {
  etat: 'lu';
  layout: RepositoryLayout;
  path: string;
  /** Où se trouve la base, dans les mots des messages : « branche main ». */
  ouLaBase: string;
  surLaBase: { contenu: string; version: VersionDeFichier } | null;
  enVol: ExportEnVol[];
  historique: { etat: 'lu'; derniereVersion: VersionPubliee | null } | { etat: 'non-lu'; raison: string } | null;
  /** Le réglage effectif des fichiers pour le code et ce que la base en garde ; absent hors des tokens. */
  sorties?: SortiesDuDepot;
};

/**
 * `non-lu` : la forge a refusé la lecture, ce qui n'est pas « pas de fichier ».
 * `local` : export local, aucune lecture.
 */
export type EtatDuDepot = DepotLu | { etat: 'non-lu'; raison: string } | { etat: 'local' };

async function lireHistorique(forge: Forge, path: string): Promise<DepotLu['historique']> {
  try {
    return { etat: 'lu', derniereVersion: await forge.derniereVersion(path) };
  } catch (erreur) {
    if (erreur instanceof ErreurDeForge) return { etat: 'non-lu', raison: erreur.message };
    throw erreur;
  }
}

/**
 * Le réglage effectif des sorties et les fichiers candidats de leurs dossiers sur la base : la forge liste chaque dossier sans ses
 * sous-dossiers, puis lit le contenu de chaque `.ts` et `.json` du dossier. Sans sortie réglée, la forge n'est pas appelée.
 */
async function lireLesSorties(forge: Forge, layout: RepositoryLayout, reglagePlugin: ReglageDuPlugin): Promise<SortiesDuDepot> {
  const effectif = reglageEffectif(layout.sorties, reglagePlugin, layout.tokens);
  const candidats = new Set<string>();
  for (const reglage of effectif.reglages) {
    for (const { chemin } of await forge.listerLeDossier(reglage.dossier.replace(/\/+$/, ''))) {
      if (estCandidat(chemin, layout.tokens)) candidats.add(chemin);
    }
  }
  const { resultats } = await executerAuPlus([...candidats], async (chemin): Promise<FichierExistant | null> => {
    const fichier = await forge.lireFichier(chemin);
    return fichier && { chemin, contenu: fichier.contenu, version: fichier.version };
  }, { limite: LECTURES_SIMULTANEES });
  const existants = resultats.filter((fichier): fichier is FichierExistant => fichier !== null);
  return { ...effectif, reglagePlugin, existants };
}

/** Ce que la lecture du dépôt reçoit en plus du dépôt : le réglage des sorties que le plugin a rangé pour lui. */
export type OptionsDeLecture = { reglagePlugin?: ReglageDuPlugin };

async function lireLeDepotOuLever(
  forge: Forge,
  artifact: Pick<RepositoryArtifact, 'kind' | 'filename'>,
  { reglagePlugin = REGLAGE_DU_PLUGIN_PAR_DEFAUT }: OptionsDeLecture = {},
): Promise<DepotLu> {
  // Le repository est interrogé avant toute écriture : il est seul à savoir où
  // ses contrats vivent, et se tromper d'endroit est indétectable ensuite.
  const layout = await repositoryLayout(forge);
  const path = artifactPath({ ...artifact, content: '', warnings: [] }, layout);
  const surLaBase = await forge.lireFichier(path);
  const enVol = [...await exportsEnVol(forge, artifact.kind, path, surLaBase?.contenu ?? null)]
    .sort((gauche, droite) => dateDeCreation(droite) - dateDeCreation(gauche));
  const historique = artifact.kind === 'tokens' ? await lireHistorique(forge, path) : null;
  const sorties = artifact.kind === 'tokens' ? await lireLesSorties(forge, layout, reglagePlugin) : undefined;
  return { etat: 'lu', layout, path, ouLaBase: `branche ${forge.baseBranch}`, surLaBase, enVol, historique, ...(sorties ? { sorties } : {}) };
}

/**
 * La lecture du dépôt, faite à l'ouverture du mode Tokens et à chaque
 * Actualiser ; `null` pour un export local, où la forge n'est pas appelée.
 * Seule une `ErreurDeForge` donne l'état « non lu » ; une configuration
 * illisible reste un refus.
 */
export async function lireLeDepot(
  forge: Forge | null,
  artifact: Pick<RepositoryArtifact, 'kind' | 'filename'>,
  options: OptionsDeLecture = {},
): Promise<EtatDuDepot> {
  if (!forge) return { etat: 'local' };
  try {
    return await lireLeDepotOuLever(forge, artifact, options);
  } catch (erreur) {
    if (erreur instanceof ErreurDeDescription) throw erreur;
    if (erreur instanceof ErreurDeForge) return { etat: 'non-lu', raison: erreur.message };
    throw erreur;
  }
}

/**
 * Le verdict sur un contenu construit, sans réseau : le jumeau et le refus.
 *
 * Le jumeau se mesure à la seule dernière publication (M1), datée par sa
 * demande ou son commit. Un fichier supprimé reste publiable. Un contenu identique à une
 * publication plus ancienne n'est pas un jumeau : la publication ouvre alors
 * une demande nouvelle, que Git sait départager à la fusion.
 *
 * Un contenu différent pendant qu'une demande d'export est ouverte n'est pas un
 * refus : c'est un réexport après correction dans Figma, le geste normal. Deux
 * branches qui modifient le même fichier depuis la même base entrent en
 * conflit à la seconde fusion, et un conflit se voit.
 */
export function jugerLeDepot(
  depot: DepotLu,
  artifact: RepositoryArtifact,
): { jumeau: LectureDuDepot['jumeau']; refus: string | null } {
  const { surLaBase, enVol, path, ouLaBase, historique } = depot;
  const version = historique?.etat === 'lu' ? historique.derniereVersion : null;
  const base = surLaBase ? { contenu: surLaBase.contenu, ou: ouLaBase, url: null, creeeLe: version?.creeeLe ?? null } : null;
  let derniere: { contenu: string; ou: string; url: string | null; creeeLe: string | null } | null = enVol[0] ?? base;
  if (version && (!enVol[0] || dateDeCreation(version) > dateDeCreation(enVol[0]))) derniere = base;
  if (derniere && sameContent(derniere.contenu, artifact.content)) {
    return { jumeau: { ou: derniere.ou, url: derniere.url, creeeLe: derniere.creeeLe, ...('branche' in derniere ? { branche: derniere.branche as string } : {}) }, refus: null };
  }

  // La collision se cherche après le contrôle d'immobilité : un contenu
  // identique est un réexport par construction. Elle regarde tous les
  // occupants du chemin, pas seulement le dernier, et ne concerne que les
  // contrats : `tokens.json` est unique par repository, et son occupant n'a
  // aucune identité à comparer. `com.ucm.id` et `com.ucm.selection` identifient
  // des variables et des collections, pas l'auteur du fichier.
  if (artifact.kind === 'component') {
    const occupants = [...(surLaBase ? [{ contenu: surLaBase.contenu, ou: ouLaBase }] : []), ...enVol];
    for (const occupant of occupants) {
      const refus = refusDeCollision(occupant.contenu, artifact.content, path, occupant.ou);
      if (refus) return { jumeau: null, refus };
    }
  }
  return { jumeau: null, refus: null };
}

/**
 * Le contenu de la dernière publication de tokens (M1) : le plus récent de la demande d'export ouverte la plus récente et de la
 * dernière version de l'historique, à égalité la demande ; sans historique lu, la demande, puis le fichier de la base.
 */
export function contenuDeLaDernierePublication(depot: DepotLu): string | null {
  return laDernierePublication(depot)?.contenu ?? null;
}

/**
 * La dernière publication (M1) avec sa provenance et sa date de création : la demande ouverte, la dernière version de l'historique
 * ou le fichier de la base, que M1 laisse sans date quand l'historique n'est pas lu.
 */
export function laDernierePublication(depot: DepotLu): { contenu: string; source: 'demande' | 'historique' | 'base'; creeeLe: string | null } | null {
  const demande = depot.enVol[0] ?? null;
  const version = depot.historique?.etat === 'lu' ? depot.historique.derniereVersion : null;
  if (demande && version) {
    return dateDeCreation(version) > dateDeCreation(demande)
      ? { contenu: version.contenu, source: 'historique', creeeLe: version.creeeLe }
      : { contenu: demande.contenu, source: 'demande', creeeLe: demande.creeeLe };
  }
  if (demande) return { contenu: demande.contenu, source: 'demande', creeeLe: demande.creeeLe };
  if (version) return { contenu: version.contenu, source: 'historique', creeeLe: version.creeeLe };
  return depot.surLaBase ? { contenu: depot.surLaBase.contenu, source: 'base', creeeLe: null } : null;
}

/**
 * Pourquoi la lecture du dépôt faite à l'affichage ne suffit plus à publier : l'historique qu'elle avait lu ne se lit plus, ou
 * la dernière publication (M1) n'a plus le même contenu ni le même chemin. Le contenu porte la sélection : deux contenus
 * identiques n'ont qu'une `com.ucm.selection`. Un fichier fusionné puis supprimé par le job garde le contenu de sa dernière
 * version, donc ne change rien.
 */
export type ChangementDuDepot = 'historique-perdu' | 'publication-changee';

export function changementDuDepot(affiche: DepotLu, relu: DepotLu): ChangementDuDepot | null {
  if (affiche.historique?.etat === 'lu' && relu.historique?.etat !== 'lu') return 'historique-perdu';
  const memeFichier = affiche.path === relu.path;
  return memeFichier && contenuDeLaDernierePublication(affiche) === contenuDeLaDernierePublication(relu) ? null : 'publication-changee';
}

/**
 * `avecTokens` ajoute la lecture de l’état des tokens pour un composant. L’analyse
 * la demande ; la publication, qui refait cette lecture, ne la demande pas.
 * Lecture et jugement du dépôt sont ceux de `lireLeDepot` et `jugerLeDepot` :
 * le verdict n'a qu'une source. `depot` : une lecture déjà faite, que l'appelant a comparée à celle qu'il affichait.
 */
export async function lireAvantEcriture(
  forge: Forge,
  artifact: RepositoryArtifact,
  { avecTokens = false, depot: lu }: { avecTokens?: boolean; depot?: DepotLu } = {},
): Promise<LectureDuDepot> {
  const depot = lu ?? await lireLeDepotOuLever(forge, artifact);
  const { layout, path, surLaBase } = depot;
  const { jumeau, refus } = jugerLeDepot(depot, artifact);
  if (jumeau || refus || !avecTokens || artifact.kind !== 'component') {
    return { layout, path, surLaBase, jumeau, refus, objetsDuRefus: refus ? [{ sorte: 'fichier', chemin: path }] : [], tokens: null };
  }
  const etat = await etatDesTokens(forge, layout, artifact.content);
  return {
    layout, path, surLaBase, jumeau: null, refus: etat.refus,
    objetsDuRefus: etat.refus ? [{ sorte: 'fichier', chemin: layout.tokens }] : [],
    tokens: etat.tokens,
    ...(etat.variablesAbsentes ? { variablesAbsentes: etat.variablesAbsentes.map((reference) => cheminDeReference(reference) ?? reference) } : {}),
  };
}

/** Un fichier de tokens existe déjà et ne porte aucun `com.ucm.id` : cette publication change chaque feuille. */
function ajouteLesIdentifiants(depot: DepotLu, artifact: RepositoryArtifact): boolean {
  if (artifact.kind !== 'tokens') return false;
  const precedent = contenuDeLaDernierePublication(depot);
  return precedent !== null && !contientDesIdentifiants(precedent);
}

/**
 * Écrit l'artefact de l'export sur une branche dédiée, puis ouvre la demande. Avec des sorties réglées, la même demande dépose
 * `tokens.json`, les fichiers de sortie nouveaux ou modifiés et le retrait des fichiers que la sortie ne produit plus.
 *
 * Rien n'est écrit avant d'avoir cherché l'artefact aux deux seuls endroits où
 * il peut déjà être : la branche de base, et les demandes d'export encore
 * ouvertes. Une demande vide n'a jamais eu de raison d'exister ; une seconde
 * demande identique non plus : `tokens.json` identique sans fichier de sortie à écrire ni à retirer rend `unchanged`.
 * Un `tokens.json` identique à une demande ouverte, avec des sorties à écrire, ne s'écrit que si la base en diffère.
 *
 * `sortis` : les chemins que la dernière publication du plugin vers ce dépôt a sortis (`EnvoiRange.sortis`), seule marque d'un `.json` retirable.
 */
export async function publishArtifact(
  forge: Forge,
  artifact: RepositoryArtifact,
  date = new Date(),
  annoncer?: (texte: string) => void,
  { depot: lu, sortis }: { depot?: DepotLu; sortis?: readonly string[] } = {},
): Promise<PublishResult> {
  const { forge: nomDeForge, limiteDeFichier } = forge.termes;
  if (utf8ByteLength(artifact.content) > limiteDeFichier.octets) {
    const sujet = artifact.kind === 'tokens' ? `Le fichier ${artifact.filename}` : 'Le contrat';
    throw new ErreurDeForge(
      `${sujet} dépasse la limite ${nomDeForge} de ${limiteDeFichier.libelle}. Il reste disponible en téléchargement local.`,
    );
  }
  // La lecture est refaite ici, même quand le pré-vol vient de la faire : entre
  // les deux, le dépôt a pu bouger. Une analyse qui autoriserait une
  // écriture sur la foi d'une lecture périmée serait pire que pas d'analyse.
  // Les tokens passent leur lecture : le sandbox vient de la comparer à celle que le designer voyait.
  const depot = lu ?? await lireLeDepotOuLever(forge, artifact);
  const { layout, path, surLaBase, jumeau, refus } = await lireAvantEcriture(forge, artifact, { depot });
  const sorties = sortiesAPublier(depot, artifact, limiteDeFichier.octets, nomDeForge, sortis);
  const modifiees = sorties?.fichiers.filter(({ etat }) => etat !== 'inchange') ?? [];
  if (jumeau && (modifiees.length === 0 || await sortiesDejaDansLaDemande(forge, jumeau.branche, modifiees))) {
    return { status: 'unchanged', path, source: layout.source, ou: jumeau.ou, pullRequestUrl: jumeau.url, creeeLe: jumeau.creeeLe, ...(sorties ? { sortis: sorties.sortis } : {}) };
  }
  if (refus) throw new ErreurDeForge(refus);

  const branch = exportBranchName(artifact.kind, date);
  const titre = titreDeLExport(artifact.filename);
  annoncer?.(TEXTES.tokens.ecritureFichier(artifact.filename));
  const retraits = modifiees.filter(({ etat }) => etat === 'retrait');
  // Avec des sorties à écrire, un `tokens.json` que la base a déjà ne s'écrit pas : la forge n'a rien à y changer.
  const ecrireLeFichier = modifiees.length === 0 || !surLaBase || !sameContent(surLaBase.contenu, artifact.content);
  const demande = await forge.publier({
    branche: branch,
    base: forge.baseBranch,
    fichiers: [
      ...(ecrireLeFichier ? [{ chemin: path, contenu: artifact.content, version: surLaBase?.version ?? null }] : []),
      ...modifiees.filter(({ etat }) => etat === 'nouveau' || etat === 'modifie')
        .map(({ chemin, contenu, version }) => ({ chemin, contenu: contenu as string, version })),
    ],
    ...(retraits.length > 0 ? { suppressions: retraits.map(({ chemin, version }) => ({ chemin, version: version as VersionDeFichier })) } : {}),
    message: titre,
    titre,
    corps: corpsDeLaDemande(path, artifact, forge, ajouteLesIdentifiants(depot, artifact), sorties),
  });

  return { status: 'created', path, branch, pullRequestUrl: demande.url, source: layout.source, creeeLe: demande.creeeLe, ...(sorties ? { sortis: sorties.sortis } : {}) };
}

/** Les fichiers de sortie à écrire sont-ils déjà ce que la demande ouverte porte sur sa branche (un retrait : le fichier n'y est plus) ? */
async function sortiesDejaDansLaDemande(forge: Forge, branche: string | undefined, modifiees: readonly FichierDeSortieEtat[]): Promise<boolean> {
  if (branche === undefined) return false;
  const { resultats } = await executerAuPlus(modifiees, async ({ chemin, contenu }) => {
    const fichier = await forge.lireFichier(chemin, branche);
    return contenu === null ? fichier === null : fichier !== null && fichier.contenu === contenu;
  }, { limite: LECTURES_SIMULTANEES });
  return resultats.length === modifiees.length && resultats.every(Boolean);
}

/**
 * Les fichiers de sortie de la publication d'un `tokens.json`, avec leur état contre la base : `null` sans sortie réglée, et quand le kit
 * refuse un token (la demande écrit `tokens.json` seul, laisse les fichiers du dépôt tels quels et ne renvoie pas `sortis`). Un fichier
 * trop gros lève : la forge ne l'accepterait pas.
 */
function sortiesAPublier(
  depot: DepotLu,
  artifact: RepositoryArtifact,
  limite: number,
  nomDeForge: string,
  sortis: readonly string[] | undefined,
): { provenance: SortiesDuDepot['provenance']; fichiers: FichierDeSortieEtat[]; sortis: string[] } | null {
  const { sorties } = depot;
  if (artifact.kind !== 'tokens' || !sorties || sorties.reglages.length === 0) return null;
  const calcul = calculerLesSorties(artifact.content, sorties, sortis);
  if ('refus' in calcul) return null;
  for (const { chemin, contenu } of calcul.fichiers) {
    if (contenu !== null && utf8ByteLength(contenu) > limite) {
      throw new ErreurDeForge(`Le fichier ${chemin} dépasse la limite ${nomDeForge}. Il ne peut pas être publié.`);
    }
  }
  return { provenance: sorties.provenance, fichiers: calcul.fichiers, sortis: cheminsProduits(calcul.fichiers) };
}
