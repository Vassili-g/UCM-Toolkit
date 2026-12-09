/**
 * Les cartes d'Architect : une par code, genre et forme du catalogue. Les constats viennent de l'instantané des phrases du kit
 * (`phrases-des-constats.json`, des composants au nom plausible) et de points du moteur de l'Exporter que `constatsDuMoteur` range. Chaque
 * constat passe par la chaîne du panneau (`elementsDuPanneau`), puis par la conversion que le plugin emploie : `carteDeCorrection`,
 * `carteDeQuestionCommune`, `carteDeConstat` ou `carteDInformation`. Aucune carte n'est écrite ici.
 *
 * Une carte montre le constat que le plugin montrerait seul, avec les constats de même code, genre et contexte que le plugin réunit dans
 * la même carte (au plus trois). Les options sont celles d'un panneau à jour, sans layer sélectionné : seules les corrections de
 * déliaison sont cochées, comme à la première analyse.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CODES_DES_CONSTATS } from '@ucm-kit/core/controles';
import { TYPES_D_ALERTE, type CarteDeConstat, type TypeDAlerte } from '@ucm-kit/core/referentiel';

import { constatsDuMoteur } from '../../../packages/plugin-architect/src/constatsDuMoteur';
import type { Constat } from '../../../packages/plugin-architect/src/messages/commun';
import { carteDeCorrection } from '../../../packages/plugin-architect/src/ui/corrections/carte';
import { carteDeConstat, carteDInformation, carteSansTokens } from '../../../packages/plugin-architect/src/ui/ignores/carte';
import { ligneDInformation } from '../../../packages/plugin-architect/src/ui/panneau/informations';
import { elementsDuPanneau } from '../../../packages/plugin-architect/src/ui/panneau/elements';
import { mentionDesVariants } from '../../../packages/plugin-architect/src/ui/mentions';
import { carteDeQuestionCommune } from '../../../packages/plugin-architect/src/ui/questions/carte';
import { carteDeConstatDeStructure } from '../../../packages/plugin-architect/src/ui/structure/carte';
import { lireLesConstats, type Noms } from '../../../packages/plugin-architect/src/ui/structure/lecture';
import type { ContexteDeCartes } from '../../../packages/plugin-architect/src/ui/corrections/modele';
import type { CarteDePage, ManqueDeLaPage } from './types';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const INSTANTANE = 'packages/kit/tests/fixtures/phrases-des-constats.json';

interface ContexteBrut {
  readonly composant: string;
  readonly variants: readonly { id: string; nom: string }[];
  readonly layers: readonly (readonly [string, string])[];
}
interface CasBrut {
  readonly nom: string;
  readonly contexte: string;
  readonly constat: Constat;
}
interface Instantane {
  readonly contextes: Readonly<Record<string, ContexteBrut>>;
  readonly cas: readonly CasBrut[];
}

/** Le nom d'une valeur d'axe ou d'un layer qui n'est pas un nom de designer : une lettre seule, ou un composant interne qui commence par un point. */
const nomPlausible = (nom: string): boolean => nom.length > 1;
const valeursDeVariant = (nom: string): string[] => nom.split(', ').map((paire) => paire.split('=').at(-1) ?? '');

/** Un contexte réaliste : aucun variant ni layer nommé « a », « b » ou « c ». */
export function contexteRealiste(contexte: ContexteBrut): boolean {
  return !contexte.composant.startsWith('.')
    && contexte.variants.every(({ nom }) => valeursDeVariant(nom).every(nomPlausible))
    && contexte.layers.every(([, nom]) => nomPlausible(nom));
}

const FORMES = { correction: 'correction', question: 'question', afaire: 'constat à faire', information: 'information' } as const;
type Forme = keyof typeof FORMES;

const libelleDuGenre = (genre: TypeDAlerte): string => TYPES_D_ALERTE.find(({ id }) => id === genre)?.libelle ?? genre;

/** Le code, le genre et la forme de la carte ; une information ne répète pas sa forme, que son genre dit déjà. */
const titreDeLaCarte = (code: string, genre: TypeDAlerte, forme: string): string =>
  [code, libelleDuGenre(genre), ...(forme === FORMES.information ? [] : [forme])].join(' · ');

/** Les points du moteur de l'Exporter que le catalogue range sous un code d'Architect, pour les genres que l'instantané ne montre pas. */
type Moteur = Parameters<typeof constatsDuMoteur>[0];
type PointDuMoteur = Moteur['parties'] extends ReadonlyMap<string, infer Point> ? Point : never;
const POINTS_DU_MOTEUR: readonly Pick<PointDuMoteur, 'famille' | 'titre' | 'elements' | 'severite'>[] = [
  { famille: 'proprietes', titre: 'Component Set « Pastille » : une combinaison de valeurs n’a pas de variant.', elements: ['Size=Large, State=Disabled'] },
  { famille: 'proprietes', titre: 'Component Set « Pastille » : la valeur « Big » n’est pas reconnue pour la propriété « Size ».', severite: 'danger' },
  { famille: 'variables', titre: 'Layer « Contour » : son stroke n’est relié à aucune variable.', severite: 'danger' },
  { famille: 'disposition', titre: 'Layer « Fond » : il est masqué, et aucune propriété ne pilote sa visibilité.', severite: 'danger' },
  { famille: 'non-exportes', titre: 'Layer « Contour » : l’alignement du stroke est illisible.', severite: 'danger' },
  { famille: 'regles', titre: 'Règles : le marqueur « À compléter » est resté.', severite: 'danger' },
];

function constatsDesPointsDuMoteur(): { constats: Constat[]; contexte: ContexteBrut } {
  const contexte: ContexteBrut = {
    composant: 'Pastille',
    variants: ['Size=Small, State=Default', 'Size=Large, State=Default', 'Size=Small, State=Disabled'].map((nom, rang) => ({ id: `v${rang}`, nom })),
    layers: [['l1', 'Libelle'], ['l2', 'Fond']],
  };
  const parties = new Map<string, PointDuMoteur>();
  const localisations = new Map<string, string[]>();
  const warnings: string[] = [];
  POINTS_DU_MOTEUR.forEach((point, rang) => {
    const cle = `point:${rang}`;
    warnings.push(cle);
    parties.set(cle, { ...point, impact: 'Le contrat de Pastille ne décrit pas ce variant.', action: 'Corrigez le variant dans Figma, puis relancez l’analyse.' });
    localisations.set(cle, ['v1']);
  });
  return { constats: constatsDuMoteur({ warnings, parties, localisations }, new Set(contexte.variants.map(({ id }) => id))), contexte };
}

/**
 * Le constat C13 d'un cas C12 de l'instantané : même question de nom de valeur, avec deux candidats au lieu d'un. L'instantané n'a aucun
 * C13, et le moteur du kit le produit sur ce seul critère (`nommage.ts`, candidat unique ou non).
 */
function constatC13(cas: readonly CasBrut[]): CasBrut | null {
  const base = cas.find(({ constat }) => constat.code === 'C12' && (constat.question?.candidats.length ?? 0) === 1);
  if (base === undefined) return null;
  const question = base.constat.question!;
  return { ...base, nom: 'C13 dérivé du cas C12', constat: { ...base.constat, id: 'C13:outlined', code: 'C13', type: 'verifier', question: { ...question, id: 'q:C13:outlined', candidats: [...question.candidats, { nom: 'bordered' }] } } };
}

function formesDuPanneau(constats: readonly Constat[], contexte: ContexteDeCartes): { forme: Forme; cartes: CarteDeConstat[] }[] {
  const options = { selectionnes: [] as string[], inactif: false };
  const panneau = elementsDuPanneau(constats, contexte);
  const sortie: { forme: Forme; cartes: CarteDeConstat[] }[] = [];
  const coches = new Set(panneau.elements.flatMap((element) => element.corrections.flatMap((carte) => carte.lignes.filter((ligne) => ligne.correction.sorte === 'delier').map((ligne) => ligne.id))));
  const corrections = panneau.elements.flatMap((element) => element.corrections);
  if (corrections.length > 0) sortie.push({ forme: 'correction', cartes: corrections.map((carte) => carteDeCorrection(carte, contexte, { cochees: coches, selectionnes: [], inactif: false }).carte) });
  const questions = panneau.elements.flatMap((element) => element.questions);
  if (questions.length > 0) {
    sortie.push({
      forme: 'question',
      cartes: questions.map((groupe) => {
        const { carte } = groupe;
        const pour = carte.contexte ?? { composant: carte.composant ?? '', variants: contexte.variants, layers: new Map<string, string>() };
        return carteDeQuestionCommune(groupe, pour, { ...options, plusTard: false });
      }),
    });
  }
  const aFaire = panneau.elements.flatMap((element) => element.aFaire);
  if (aFaire.length > 0) sortie.push({ forme: 'afaire', cartes: aFaire.map((carte) => carteDeConstat(carte, contexte, options)) });
  if (panneau.informations.length > 0) sortie.push({ forme: 'information', cartes: panneau.informations.map((constat) => carteDInformation(ligneDInformation(constat, contexte), contexte, options)) });
  return sortie;
}

const SANS_NOMS: Noms = { nom: () => null, cle: () => null };

/**
 * Les constats C82 que le mode Tokens range : le contrôle d'intégrité du kit les écrit sur un relevé de variables, que la page n'a pas.
 * Ces deux constats portent les faits que `integrite.ts` écrit pour un rôle absent d'une palette (genre `variable-absente`) et pour une
 * variable sur la rampe d'une autre palette (genre `rampe-autre-palette`) ; la carte vient de `lireLesConstats` et de
 * `carteDeConstatDeStructure`, comme dans le panneau.
 */
function cartesDeStructure(): CarteDePage[] {
  const constat = (id: string, type: TypeDAlerte, faits: Constat['faits'], question?: Constat['question']): Constat =>
    ({ id, code: 'C82', type, famille: 'liaisons', variants: [], layers: [], faits, ...(question === undefined ? {} : { question }) });
  const constats = [
    constat('C82:variable-absente:theme|primary/surface/subtle', 'corriger', { genre: 'variable-absente', variable: 'surface/subtle', groupe: 'primary' }),
    constat('C82:rampe-autre-palette:v-fond-bouton:light', 'verifier', { genre: 'rampe-autre-palette', variable: 'primary/solid/background', mode: 'light', rampe: 'ambre', rampeDeLaPalette: 'cobalt' },
      { id: 'C82:rampe-autre-palette:v-fond-bouton:light', candidats: [{ cle: 'v-cobalt', nom: 'color/cobalt/light/500' }, { cle: 'v-ambre', nom: 'color/ambre/light/500' }] }),
  ];
  return lireLesConstats(constats, SANS_NOMS).map((lu): CarteDePage => {
    const question = lu.choix.length > 0;
    return {
      cle: `C82|${lu.type}|structure`, code: 'C82', genre: lu.type, forme: question ? FORMES.question : FORMES.afaire,
      titre: titreDeLaCarte('C82', lu.type, question ? FORMES.question : FORMES.afaire),
      origine: 'constat écrit pour la page, sur les faits de packages/kit/src/controles/integrite.ts',
      carte: carteDeConstatDeStructure(lu, { inactif: false, question }),
    };
  });
}

/** Les cartes d'Architect et ce que le catalogue a de plus que la page. */
export function cartesDArchitect(): { cartes: CarteDePage[]; sansCarte: ManqueDeLaPage[]; genresSansCarte: ManqueDeLaPage[] } {
  const instantane = JSON.parse(readFileSync(path.join(racine, INSTANTANE), 'utf8')) as Instantane;
  const catalogue = new Map<string, (typeof CODES_DES_CONSTATS)[number]>(CODES_DES_CONSTATS.map((entree) => [entree.code, entree]));
  const cas: CasBrut[] = [...instantane.cas];
  const c13 = constatC13(cas);
  if (c13 !== null) cas.push(c13);
  const moteur = constatsDesPointsDuMoteur();
  const sources: { contexte: ContexteBrut; origine: string; constats: readonly Constat[] }[] = [];
  const parContexte = new Map<string, Constat[]>();
  for (const { contexte, constat } of cas) {
    if (!catalogue.has(constat.code)) continue;
    const brut = instantane.contextes[contexte];
    if (!contexteRealiste(brut)) continue;
    const cle = `${contexte}\u0000${constat.code}\u0000${constat.type}`;
    parContexte.set(cle, [...(parContexte.get(cle) ?? []), constat]);
  }
  for (const [cle, constats] of parContexte) sources.push({ contexte: instantane.contextes[cle.split('\u0000')[0]], origine: `${INSTANTANE}, ${cle.split('\u0000')[0]}`, constats: constats.slice(0, 3) });
  for (const constat of moteur.constats) sources.push({ contexte: moteur.contexte, origine: 'point du moteur de l’Exporter écrit pour la page', constats: [constat] });

  const trouvees = new Map<string, CarteDePage>();
  for (const { contexte: brut, origine, constats } of sources) {
    const { code, type } = constats[0];
    const contexte: ContexteDeCartes = { composant: brut.composant, variants: brut.variants, layers: new Map(brut.layers), constats };
    for (const { forme, cartes } of formesDuPanneau(constats, contexte)) {
      const cle = `${code}|${type}|${forme}`;
      if (trouvees.has(cle) || cartes.length === 0) continue;
      trouvees.set(cle, { cle, code, genre: type, forme: FORMES[forme], titre: titreDeLaCarte(code, type, FORMES[forme]), origine, carte: cartes[0] });
    }
  }
  const sansTokens = sansLesTokens(instantane);
  const cartes = [...trouvees.values(), ...cartesDeStructure()].sort((a, b) => ordreDuCode(a.code!) - ordreDuCode(b.code!) || a.cle.localeCompare(b.cle, 'fr'));
  if (sansTokens !== null) cartes.push(sansTokens);
  const sansCarte: ManqueDeLaPage[] = [];
  const genresSansCarte: ManqueDeLaPage[] = [];
  for (const { code, types } of CODES_DES_CONSTATS) {
    const montres = new Set(cartes.filter((carte) => carte.code === code).map((carte) => carte.genre));
    if (montres.size === 0) sansCarte.push({ code, raison: 'Aucun constat de ce code dans l’instantané du kit ni dans les points écrits pour la page.' });
    else for (const genre of types) if (!montres.has(genre)) genresSansCarte.push({ code, genre, raison: RAISONS_DE_GENRE[`${code}|${genre}`] ?? 'Aucun constat de ce genre dans l’instantané du kit ni dans les points écrits pour la page.' });
  }
  return { cartes, sansCarte, genresSansCarte };
}

/** Pourquoi un genre n'a pas de carte quand la raison n'est pas l'absence de constat. */
const RAISONS_DE_GENRE: Readonly<Record<string, string>> = {
  'C82|info': 'Ce constat n’est pas une carte : le mode Tokens le montre en tête de l’écran, hors des cartes (`informationDuTheme`).',
};

const ordreDuCode = (code: string): number => CODES_DES_CONSTATS.findIndex((entree) => entree.code === code);

/** La carte du composant sans token : l'analyse la pose sans constat, sur le premier composant réaliste qui a des variants. */
function sansLesTokens(instantane: Instantane): CarteDePage | null {
  const brut = Object.values(instantane.contextes).find((contexte) => contexteRealiste(contexte) && contexte.variants.length >= 3);
  if (brut === undefined) return null;
  const variantes = mentionDesVariants(brut.composant, brut.variants, []);
  return {
    cle: 'sans-tokens', titre: 'Composant sans token', origine: `${INSTANTANE}, ${brut.composant}`,
    carte: carteSansTokens(brut.composant, variantes, brut.variants.length, brut.layers.length),
  };
}
