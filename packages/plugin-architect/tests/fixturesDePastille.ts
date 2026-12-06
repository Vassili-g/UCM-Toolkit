/**
 * Les composants inventés des mentions (P42) : `Pastille` (quatre propriétés de variant), sa pièce `.enveloppePastille`, les dépendances
 * `Pictogramme`, `Medaillon` et `Cadre`, leur tracé `Trait`, et `Etiquette` dont `Type` et `Size` valent tous deux `Default`. Ce sont des
 * jeux artificiels, jamais la capture d'un fichier Figma. Les tests des cartes et les états de la galerie lisent ce seul fichier.
 */
import type { Constat, Correction, LayerLu, ReleveDeComposant } from '@ucm-kit/core/controles';

import { avecLesMentionsDeLayers } from '../src/mentionsDesConstats';
import { texteDeLaMention } from '../src/ui/mentions';
import type { Mention } from '@ucm-kit/core/referentiel';

/** Le texte accessible des morceaux d'une carte, mentions comprises. */
export const texteDesMorceaux = (morceaux: readonly unknown[]): string => morceaux.map((morceau) => {
  if (typeof morceau === 'string') return morceau;
  const m = morceau as { mention?: Mention; chemin?: string; code?: string; variant?: string };
  return m.mention ? texteDeLaMention(m.mention) : m.chemin ?? m.code ?? m.variant ?? '';
}).join('');

const TEINTES = ['Primaire', 'Neutre', 'Danger'];
const FORMES = ['Ronde', 'Carree'];
const ETATS = ['Repos', 'Survol', 'Inactif'];
const TAILLES = ['Petite', 'Moyenne', 'Grande'];
export const nomDe = (teinte: string, forme: string, etat: string, taille: string): string => `Teinte=${teinte}, Forme=${forme}, Etat=${etat}, Taille=${taille}`;
const COMBINAISONS = TEINTES.flatMap((t) => FORMES.flatMap((f) => ETATS.flatMap((e) => TAILLES.map((s) => ({ t, f, e, s })))));
export const variants = COMBINAISONS.map(({ t, f, e, s }, rang) => ({ id: `v${rang}`, nom: nomDe(t, f, e, s) }));
export const idDe = (teinte: string, forme: string, etat: string, taille: string): string => variants.find(({ nom }) => nom === nomDe(teinte, forme, etat, taille))!.id;
const idsOu = (filtre: (c: { t: string; f: string; e: string; s: string }) => boolean): string[] => COMBINAISONS.flatMap((c, rang) => (filtre(c) ? [`v${rang}`] : []));

const layer = (id: string, nom: string, type: string, parent: string | null, extras: Partial<LayerLu> = {}): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 20 }, peintures: [], liaisons: [], valeursEnDur: [], ...extras,
});
const instance = (id: string, nom: string, parent: string | null, sorte: 'piece-interne' | 'dependance', extras: Partial<LayerLu> = {}): LayerLu =>
  layer(id, nom, 'INSTANCE', parent, { sorte, instanceDe: { cle: `k:${nom}`, nom, distante: sorte === 'dependance', pilotee: null }, ...extras });
const peinture = { champ: 'fills' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL' };
const traceDe = (id: string): Partial<LayerLu> => ({
  peinturesDInstance: [{ calque: { id, nom: 'Trait', type: 'VECTOR' }, champ: 'fills', indice: 0, posee: { peinture, liaison: null } as never, attendue: null }],
});

const racine = layer('racine', 'Pastille', 'FRAME', null);
const libelle = layer('libelle', 'Libelle', 'TEXT', 'racine');
const pictogramme = instance('picto', 'Pictogramme', 'racine', 'dependance', traceDe('trait'));
const enveloppe = instance('enveloppe', '.enveloppePastille', 'racine', 'piece-interne');
const contour = layer('contour', 'Contour', 'FRAME', null, { strokeWeight: 1 });
/** Dans la pièce : un pictogramme (un porteur de plus), et une chaîne de trois dépendances (quatre porteurs avec la pièce). */
const pictoDeLEnveloppe = instance('picto2', 'Pictogramme', 'contour', 'dependance', traceDe('trait2'));
const chaine1 = instance('chaine1', 'Pictogramme', 'contour', 'dependance');
const chaine2 = instance('chaine2', 'Medaillon', 'chaine1', 'dependance');
const chaine3 = instance('chaine3', 'Cadre', 'chaine2', 'dependance', traceDe('trait3'));

export const jeu: ReleveDeComposant = {
  version: 1, jeu: { cle: 'k', id: '1', nom: 'Pastille' },
  proprietes: [
    { nom: 'Teinte', type: 'VARIANT', valeurs: TEINTES, defaut: 'Primaire' }, { nom: 'Forme', type: 'VARIANT', valeurs: FORMES, defaut: 'Ronde' },
    { nom: 'Etat', type: 'VARIANT', valeurs: ETATS, defaut: 'Repos' }, { nom: 'Taille', type: 'VARIANT', valeurs: TAILLES, defaut: 'Petite' },
  ],
  variants: COMBINAISONS.map(({ t, f, e, s }, rang) => ({
    id: `v${rang}`, nom: nomDe(t, f, e, s), valeurs: { Teinte: t, Forme: f, Etat: e, Taille: s }, modesEffectifs: {}, layers: rang === 0 ? [racine, libelle, pictogramme, enveloppe] : [],
  })),
  wrappers: [{ id: 'w', cle: 'kw', nom: '.enveloppePastille', proprietes: [], variants: [{ id: 'wv', nom: 'Default', valeurs: {}, liaisons: [], layers: [contour, pictoDeLEnveloppe, chaine1, chaine2, chaine3] }] }],
  lecture: { layersLus: 9, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
} as unknown as ReleveDeComposant;

const constat = (id: string, code: string, famille: Constat['famille'], ids: readonly string[], layers: string[], faits: Constat['faits'], reste: Partial<Constat> = {}): Constat =>
  ({ id, code, type: 'corriger', famille, variants: [...ids], layers, faits, ...reste }) as Constat;

const correction = (id: string, layerId: string): Correction => ({
  id, sorte: 'liaison', cible: { layer: layerId, champ: 'fills' }, avant: null, apres: { cle: 'k-fg', nom: 'Pastille/Color/foreground' },
  aRelire: { axes: {}, regle: 'Une icône posée se lie à un token de son composant.', avant: null },
});
/** Huit variantes qui n'ont aucune valeur commune : le nombre seul, et la liste à déplier. */
export const SANS_COMMUN = [
  ['Primaire', 'Ronde', 'Repos', 'Petite'], ['Neutre', 'Ronde', 'Survol', 'Moyenne'], ['Danger', 'Carree', 'Inactif', 'Grande'], ['Primaire', 'Carree', 'Survol', 'Grande'],
  ['Neutre', 'Carree', 'Repos', 'Petite'], ['Danger', 'Ronde', 'Repos', 'Moyenne'], ['Primaire', 'Ronde', 'Inactif', 'Moyenne'], ['Neutre', 'Carree', 'Inactif', 'Petite'],
].map(([t, f, e, s]) => idDe(t, f, e, s));
const faitsDeC92 = (instanceNom: string, trait: string): Constat['faits'] => ({
  hote: 'Pastille', variante: variants[0].nom, instance: instanceNom, composant: instanceNom, calque: 'Trait', champ: 'fills', indice: 0, origine: 'en-dur', surcharge: trait,
});
export const C92 = constat('C92:picto', 'C92', 'liaisons', SANS_COMMUN, ['picto'], faitsDeC92('Pictogramme', 'trait'), { correction: correction('cor:C92', 'picto') });
/** Le même constat sur le pictogramme que porte la pièce : deux porteurs. */
export const C92_DEUX_PORTEURS = constat('C92:picto-piece', 'C92', 'liaisons', SANS_COMMUN, ['picto2'], faitsDeC92('Pictogramme', 'trait2'), { correction: correction('cor:C92:piece', 'picto2') });
/** Le même constat sur une chaîne de dépendances dans la pièce : quatre porteurs, abrégés. */
export const C92_ABREGE = constat('C92:picto-chaine', 'C92', 'liaisons', SANS_COMMUN, ['chaine3'], faitsDeC92('Cadre', 'trait3'), { correction: correction('cor:C92:chaine', 'chaine3') });
/** Dix-huit variantes qui n'ont en commun que « Ronde ». */
export const RONDES = idsOu(({ f, s }) => f === 'Ronde' && s !== 'Grande');
export const C80 = constat('C80:contour', 'C80', 'tailles', RONDES, ['contour'], { champ: 'strokeWeight', token: 'Stroke/outline-weight', couche: 'Layout', calque: 'Contour' });
/** Cinq variantes qui partagent « Neutre » et « Ronde ». */
export const NEUTRES = idsOu(({ t, f, e, s }) => t === 'Neutre' && f === 'Ronde' && ((e === 'Repos') || (e === 'Survol' && s !== 'Grande')));
export const faitsDeC49 = { usage: 'texte', champ: 'fills', calque: 'Libelle', rapport: 3.1, seuil: 4.5, mode: 'Theme en Dark', premierPlan: '#9ca3af', fond: '#ffffff' };
export const C49 = constat('C49:libelle', 'C49', 'contraste', NEUTRES, ['libelle'], faitsDeC49);
/** Le même constat sans variante nommée : il vise tout le composant. */
export const C49_TOUT = constat('C49:tout', 'C49', 'contraste', [], ['libelle'], faitsDeC49);
export const C42 = constat('C42:interaction', 'C42', 'export', [idDe('Primaire', 'Ronde', 'Survol', 'Moyenne')], [], {
  titre: `${nomDe('Primaire', 'Ronde', 'Survol', 'Moyenne')} a une interaction vers un layer supprimé.`, action: 'Retirez-la dans « Prototype », « Interactions »', geste: 'prototype',
}, { type: 'verifier' });

/** Les constats de Pastille avec leur mention de layer, comme le sandbox les rend. */
export const constatsDePastille = (constats: readonly Constat[]): Constat[] => avecLesMentionsDeLayers(jeu, constats);

/** `Etiquette` : `Type` et `Size` valent tous deux `Default`, donc les deux valeurs s'écrivent avec le nom de leur propriété. */
export const variantsDEtiquette = [
  { id: 'e0', nom: 'Type=Default, Size=Default' }, { id: 'e1', nom: 'Type=Default, Size=Large' },
  { id: 'e2', nom: 'Type=Outline, Size=Default' }, { id: 'e3', nom: 'Type=Outline, Size=Large' },
];
export const C42_ETIQUETTE = constat('C42:etiquette', 'C42', 'export', ['e0'], [], {
  titre: 'Type=Default, Size=Default a une interaction vers un layer supprimé.', action: 'Retirez-la dans « Prototype », « Interactions »', geste: 'prototype',
}, { type: 'verifier' });
