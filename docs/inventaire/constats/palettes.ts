/**
 * Les cartes de Palettes : un constat de chaque sorte du tableau de couverture de P43 (contraste d'un groupe, garantie, alertes de
 * proximité, de référence et de fond, comparaison, issues d'écriture). Chaque message vient de `src/i18n/fr.ts` et passe par
 * `carteDeConstat` du plugin, puis par `colorierLaCarte` : les palettes citées prennent la rampe de la recette. Palettes est bilingue, la
 * page montre le français.
 *
 * La page n'invente qu'une recette de deux palettes, Azur et Corail. Les cibles d'un message deviennent ses actions comme dans
 * `blocDeConstat` (`src/ui/constats.ts`). Cette copie reste ici, car `blocDeConstat` lie un nœud du DOM et ne s'appelle pas sans lui.
 */
import type { ActionDeCarte } from '@ucm-kit/core/referentiel';
import { GARANTIES, recetteParDefaut, type Alerte, type ManqueDeGarantie, type Profil, type Promesse, type Recette, type Severite } from 'ucm-couleur';
import { TEXTES_DE_LA_CARTE } from '../../../packages/plugin-palettes/src/i18n/fr';
import * as fr from '../../../packages/plugin-palettes/src/i18n/fr';
import type { CibleDAction, GroupeDePromesses } from '../../../packages/plugin-palettes/src/presentation';
import { ciblesDeLAlerte, ciblesDeLaPromesse } from '../../../packages/plugin-palettes/src/presentation';
import { carteDeConstat, type OptionsDeCarte } from '../../../packages/plugin-palettes/src/ui/constats';
import { colorierLaCarte, rampeDeLaRecette } from '../../../packages/plugin-palettes/src/ui/couleursDesConstats';
import { carteDuConstatDeComparaison } from '../../../packages/plugin-palettes/src/ui/harmonisation/carteDeConstatDeComparaison';
import type { ConstatDeComparaison } from '../../../packages/plugin-palettes/src/harmonisation';
import type { CarteDePage } from './types';

const RECETTE: Recette = {
  ...recetteParDefaut(),
  palettes: [
    { id: 'p-0000000a', nom: 'Azur', reference: '#1E6FD9', derive: { lien: false, soft: { clair: 0, sombre: 0, origine: 'tailwind' }, vivid: { clair: 0, sombre: 0, origine: 'libre' } } },
    { id: 'p-0000000b', nom: 'Corail', reference: '#E8573F', derive: { lien: false, soft: { clair: 0, sombre: 0, origine: 'tailwind' }, vivid: { clair: 0, sombre: 0, origine: 'libre' } } },
  ],
};
const NOMS: Readonly<Record<string, string>> = { 'p-0000000a': 'Azur', 'p-0000000b': 'Corail' };
const nomDe = (id: string): string => NOMS[id] ?? id;
const CONTEXTE = { recette: RECETTE, nomDe };
const ORIGINE = 'recette de deux palettes, Azur et Corail, écrite pour la page';

const promesse = (profil: Profil, contraste: number): Promesse => ({
  garantie: GARANTIES[2], mode: 'dark', profil,
  premier: { nature: 'cran', cran: 800, couleur: [255, 255, 255] },
  second: { nature: 'cran', cran: 200, couleur: [16, 32, 48] },
  seuil: 4.5, contraste, verdict: contraste >= 4.5 ? 'tenue' : 'manquee',
});
const GROUPE: GroupeDePromesses = {
  garantie: GARANTIES[2], mode: 'dark', fond: { variable: 'surface/hover' }, seuil: 4.5,
  resultats: [promesse('soft', 4.62), promesse('vivid', 4.31)], manquees: 1,
};
const MANQUE: ManqueDeGarantie = { mode: 'light', cran: 700, profil: 'vivid', teinte: 10, contraste: 2.9, seuil: 3, contre: 'cranLeger' };

const ALERTES: readonly { titre: string; alerte: Alerte }[] = [
  { titre: 'Alerte, profils confondus', alerte: { code: 'profils-confondus', palette: 'p-0000000a', crans: [{ mode: 'light', cran: 100, distance: 0.01 }, { mode: 'dark', cran: 900, distance: 0.02 }], seuil: 0.03 } },
  { titre: 'Alerte, palettes proches', alerte: { code: 'palettes-proches', palettes: ['p-0000000a', 'p-0000000b'], proximite: { score: 0.6, rapportDeChroma: 1, mode: 'light', seuil: 0.05, tropProche: true, presqueIdentiques: false }, seuil: 0.05 } },
  { titre: 'Alerte, référence plus terne que Soft', alerte: { code: 'reference-plus-terne', palette: 'p-0000000a', part: 0.31, partSoft: 0.42 } },
  { titre: 'Alerte, référence plus vive que Vivid', alerte: { code: 'reference-plus-vive', palette: 'p-0000000b', part: 0.983, partVivid: 0.95 } },
  { titre: 'Alerte, fond de la page hors de la courbe', alerte: { code: 'fond-hors-courbe', mode: 'light', clarte: 0.949, cran: 0.975 } },
];

const COMPARAISONS: readonly { titre: string; constat: ConstatDeComparaison; segments: readonly string[] }[] = [
  { titre: 'Comparaison, paire trop proche', constat: { ton: 'avertissement', genre: 'paire', palettes: ['p-0000000a', 'p-0000000b'], sansSortie: false }, segments: fr.TEXTES_DE_L_HARMONISATION.comparaison.constats.paire('Azur', 'Corail', false) },
  { titre: 'Comparaison, paire qui se distingue', constat: { ton: 'succes', genre: 'separee', palettes: ['p-0000000a', 'p-0000000b'] }, segments: fr.TEXTES_DE_L_HARMONISATION.comparaison.constats.separee('Azur', 'Corail') },
  { titre: 'Comparaison, aucune paire proche', constat: { ton: 'succes', genre: 'distinctes' }, segments: [fr.TEXTES_DE_L_HARMONISATION.comparaison.constats.distinctes] },
  { titre: 'Comparaison, saturation', constat: { ton: 'info', genre: 'saturation', intensite: 'vivid', terne: 'p-0000000a', vive: 'p-0000000b' }, segments: fr.TEXTES_DE_L_HARMONISATION.comparaison.constats.saturation('vivid', 'Azur', 'Corail') },
  { titre: 'Comparaison, luminosité', constat: { ton: 'info', genre: 'luminosite', intensite: 'vivid', palette: 'p-0000000a', sens: 'claire' }, segments: fr.TEXTES_DE_L_HARMONISATION.comparaison.constats.luminosite('vivid', 'Azur', 'claire') },
];

/** Les messages d'écriture et de lecture : la sévérité est celle que l'interface donne à chacun (`blocDeConstat`). */
const MESSAGES: readonly { titre: string; severite: Severite; constat: () => fr.Constat }[] = [
  { titre: 'Écriture, nom de variable déjà pris', severite: 'alerte', constat: () => fr.nomDejaPris('Azur', 'Color/Azur/Soft/Light/50', 'Azur-2') },
  { titre: 'Écriture, destination refusée (couche)', severite: 'alerte', constat: () => fr.refusDeLaDestination('couche', 'Theme') },
  { titre: 'Écriture, destination refusée (collection)', severite: 'alerte', constat: () => fr.refusDeLaDestination('collection', 'Theme') },
  { titre: 'Écriture, mode disparu', severite: 'alerte', constat: () => fr.modeDisparu('Azur', 'Dark') },
  { titre: 'Écriture, tokens partiels', severite: 'alerte', constat: () => fr.tokensPartiels(['Color/Azur/Soft/Light/50', 'Color/Azur/Soft/Light/100']) },
  { titre: 'Écriture défaite', severite: 'alerte', constat: () => fr.ecritureDefaite('Figma a refusé la mise à jour d’une variable.', [{ nom: 'Color/Azur/Soft/Light/50', variable: true }, { nom: 'Dark', variable: false }]) },
  { titre: 'Écriture interrompue', severite: 'alerte', constat: () => fr.ecritureInterrompue('Azur', 'Figma a refusé la mise à jour d’une variable.', [{ nom: 'Color/Azur/Soft/Light/50', variable: true }]) },
  { titre: 'Écriture, modes refusés', severite: 'alerte', constat: () => fr.modesRefuses('Azur', 'Figma ne permet pas un troisième mode dans cette collection.') },
  { titre: 'Geste interrompu', severite: 'alerte', constat: () => fr.gesteInterrompu('Figma a refusé de renommer la collection.') },
  { titre: 'Reprise refusée', severite: 'alerte', constat: () => fr.repriseRefusee() },
  { titre: 'Copie refusée', severite: 'alerte', constat: () => fr.copieRefusee() },
  { titre: 'Copie sans couleur', severite: 'alerte', constat: () => fr.copieSansCouleur() },
  { titre: 'Bibliothèque illisible', severite: 'alerte', constat: () => fr.bibliothequeIllisible('La collection « Brand » n’est pas lisible.') },
  { titre: 'Refus de la page des planches', severite: 'alerte', constat: () => fr.refusDeLaPage({ issue: 'nom-pris', nom: 'Palettes' }) },
  { titre: 'Planche, écart de peinture', severite: 'alerte', constat: () => fr.ecartDePeinture('Azur', [{ nom: 'Cran 500', apercu: '#1E6FD9', peint: '#1F70DA' }]) },
  { titre: 'Planche, calques étrangers', severite: 'alerte', constat: () => fr.constatDesCalquesEtrangers('Azur', [{ nom: 'Note', type: 'TEXT' }, { nom: 'Logo', type: 'FRAME' }]) },
  { titre: 'Planche interrompue', severite: 'bloquant', constat: () => fr.dessinInterrompu('Azur', 'Figma a refusé de créer le cadre.', ['Corail'], ['Cobalt']) },
  { titre: 'Suivi des variables d’une version future', severite: 'bloquant', constat: () => fr.suiviFutur() },
  { titre: 'Recette d’une version future', severite: 'bloquant', constat: () => fr.recetteFuture(7) },
  { titre: 'Variables écrites depuis une autre recette', severite: 'bloquant', constat: () => fr.variablesSurUneAutreRecette() },
  { titre: 'Écran P3, notice', severite: 'notice', constat: () => fr.noticeDisplayP3() },
  { titre: 'Références importées, notice', severite: 'notice', constat: () => fr.referencesImportees(['Brand/primary/500']) },
];

/** Les actions d'un message : chaque cible nomme un réglage, la première en bouton bordé, comme `blocDeConstat`. */
const actionsDeCibles = (cibles: readonly CibleDAction[]): ActionDeCarte[] =>
  cibles.map((cible, rang) => ({ id: cible, libelle: fr.LIBELLES_DES_CIBLES[cible], ...(rang === 0 ? { principale: true as const } : {}) }));

/** Les cartes de Palettes, avec les mots français de la carte. */
export function cartesDePalettes(): { cartes: CarteDePage[]; textes: typeof TEXTES_DE_LA_CARTE } {
  const rampe = rampeDeLaRecette(RECETTE, (palette) => palette.nom ?? '');
  const carte = (cle: string, titre: string, fabrique: () => ReturnType<typeof carteDeConstat> | ReturnType<typeof carteDuConstatDeComparaison>): CarteDePage =>
    ({ cle, titre, origine: ORIGINE, carte: colorierLaCarte(fabrique(), rampe) });
  const options = (cibles: readonly CibleDAction[]): OptionsDeCarte => ({ actions: actionsDeCibles(cibles), titreDuDetail: fr.TEXTES.detailTechnique });
  const cartes: CarteDePage[] = [
    carte('groupe', 'Contraste d’un groupe de garanties', () => carteDeConstat(fr.constatDeGroupe(GROUPE, 'Azur'), 'promesse', options(ciblesDeLaPromesse()))),
    carte('garantie', 'Garantie d’une courbe', () => carteDeConstat(fr.constatDeGarantie(MANQUE, 'noir'), 'alerte', options([]))),
    ...ALERTES.map(({ titre, alerte }) => carte(`alerte-${alerte.code}`, titre, () => carteDeConstat(fr.constatDAlerte(alerte, CONTEXTE), 'alerte', options(ciblesDeLAlerte(alerte))))),
    ...COMPARAISONS.map(({ titre, constat, segments }) => carte(`comparaison-${constat.genre}`, titre, () => carteDuConstatDeComparaison(constat, segments, nomDe))),
    ...MESSAGES.map(({ titre, severite, constat }, rang) => carte(`message-${rang}`, titre, () => carteDeConstat(constat(), severite, options([])))),
  ];
  return { cartes, textes: TEXTES_DE_LA_CARTE };
}
