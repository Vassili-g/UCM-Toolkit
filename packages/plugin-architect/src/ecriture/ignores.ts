/**
 * Ignorer : les constats que le designer écarte, rangés dans les données
 * partagées du nœud racine, sous la clé d'Ignorer de `ESPACE_ARCHITECT`, en
 * liste JSON de clés.
 *
 * Une clé est l'identifiant d'un constat (« Ignorer »), `proposition:` suivi de
 * cet identifiant (« Ne plus proposer » : le constat reste, sa correction ou sa
 * question disparaît), ou `role-ucm:` suivi d'un rôle du thème (« Dans tout le
 * fichier » : C82 n'en cite plus aucune palette). Un fichier qui ne déclare pas UCM ne reçoit rien. Un
 * constat `limite` ne s'ignore pas : une limite de lecture ne se range pas. Ignorer un constat ou un rôle exige une justification
 * non vide, rangée sous une clé distincte ; seul « Ne plus proposer » s'en passe.
 *
 * « Garder » (portée `garde`) range l'identifiant d'un constat `gardable` dans la même liste, sans texte : sa note porte la marque « gardé ».
 * Le sceau et l'Exporter le comptent comme ignoré. « Ne plus ignorer » le retire, comme un ignoré.
 */
import { constatPorteUneProposition, GENRE_HORS_DU_GROUPE, sansLaProposition, type Constat } from '@ucm-kit/core/controles';
import { VARIABLES_DU_THEME, type VariableDuTheme } from '@ucm-kit/core/emplois';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT, documentEnUcmComplet } from '@ucm-kit/core/referentiel';
import { lireLesIgnores, lireLesNotesDesIgnores, type NoteDUnIgnore, type NotesDesIgnores, type PortDIgnores } from 'ucm-plugin-socle/src/sceau/ignores';

/** Les tests et les scripts d'Architect importent encore ces deux noms d'ici ; leur propriétaire est le socle. */
export { lireLesIgnores, type PortDIgnores };

const PREFIXE = 'proposition:';
const PREFIXE_DU_ROLE = 'role-ucm:';

/** Les genres que Garder tel quel peut ranger hors UCM dans la liste d'Ignorer. */
export const GENRES_GARDES_TELS_QUELS: readonly unknown[] = ['alias-attendu', 'mode-croise', 'style-en-dur', 'jeux-identiques', 'style-du-mode', GENRE_HORS_DU_GROUPE];

/** La clé qui retire la proposition d'un constat sans l'ignorer. */
export const cleDeLaProposition = (idDuConstat: string): string => `${PREFIXE}${idDuConstat}`;

/** Les identifiants des constats ignorés parmi des clés : les clés de proposition n'en font pas partie. */
export const constatsIgnores = (cles: readonly string[]): string[] => cles.filter((cle) => !cle.startsWith(PREFIXE) && !cle.startsWith(PREFIXE_DU_ROLE));

/** Les identifiants des constats dont la proposition (correction ou question) est retirée parmi des clés : le constat reste, sans elle. */
export const propositionsRetirees = (cles: readonly string[]): string[] => cles.filter((cle) => cle.startsWith(PREFIXE)).map((cle) => cle.slice(PREFIXE.length));

/** La clé qui écarte un rôle du thème dans tout le fichier (Q6). */
export const cleDUnRoleIgnore = (role: VariableDuTheme): string => `${PREFIXE_DU_ROLE}${role}`;

/** Les rôles du thème que le fichier ignore partout, lus parmi des clés ; une clé dont le rôle n'existe pas au référentiel est écartée. */
export function rolesIgnoresDe(cles: readonly string[]): VariableDuTheme[] {
  return VARIABLES_DU_THEME.filter((role) => cles.includes(cleDUnRoleIgnore(role)));
}

/**
 * Écarte des constats ceux dont l'identifiant est rangé, et retire leur
 * proposition (correction, corrections de renommage et question) à ceux dont la proposition l'est.
 */
export function separerLesIgnores(constats: readonly Constat[], cles: readonly string[]): { visibles: Constat[]; ignores: string[] } {
  const rangees = new Set(cles);
  const visibles: Constat[] = [];
  const ignores: string[] = [];
  for (const constat of constats) {
    if (rangees.has(constat.id)) ignores.push(constat.id);
    else if (rangees.has(cleDeLaProposition(constat.id))) visibles.push(sansLaProposition(constat));
    else visibles.push(constat);
  }
  return { visibles, ignores };
}

export type ResultatDIgnorer =
  | { readonly ecrit: true; readonly cles: string[] }
  | { readonly ecrit: false; readonly cles: string[]; readonly motif: 'non-ucm' | 'limite' | 'sans-proposition' | 'justification-vide' | 'non-gardable' | 'erreur' };

/** Un refus par lecture illisible rend les clés encore rangées : le panneau garde ses ignorés. */
const illisible = (api: PortDIgnores): ResultatDIgnorer => ({ ecrit: false, cles: lireLesIgnores(api), motif: 'erreur' });

/** Les clés à réécrire ; `null` quand la liste ou ses notes sont illisibles : les réécrire effacerait ce que le designer a rangé. */
function rangeesPourEcrire(api: PortDIgnores): string[] | null {
  try {
    lireLesNotesDesIgnores(api, true);
    return lireLesIgnores(api, true);
  } catch {
    return null;
  }
}

/**
 * Les entrées et les notes rangées que cette version ne lit pas : une version plus récente a pu les écrire, chaque écriture les garde.
 * `entiere(cle, note)` rend la note rangée avec tous ses champs quand l'écriture ne la change pas.
 */
function rangeesInconnues(api: PortDIgnores): { readonly cles: readonly unknown[]; readonly notes: Readonly<Record<string, unknown>>; readonly entiere: (cle: string, note: NoteDUnIgnore) => unknown } {
  const cles = JSON.parse(api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.ignorer) || '[]') as unknown[];
  const notes = JSON.parse(api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.justificationsDesIgnores) || '{}') as Record<string, unknown>;
  const lues = lireLesNotesDesIgnores(api);
  return {
    cles: cles.filter((cle) => typeof cle !== 'string'), notes: Object.fromEntries(Object.entries(notes).filter(([cle]) => !Object.prototype.hasOwnProperty.call(lues, cle))),
    entiere: (cle, note) => (JSON.stringify(lues[cle]) === JSON.stringify(note) ? notes[cle] : note),
  };
}

/**
 * Range `constat` (portée `constat`), sa proposition (portée `proposition`) ou
 * le constat gardé tel quel (portée `garde`, sans justification). Rien n'est
 * écrit pour un constat `limite`, pour une proposition qui n'existe pas, pour
 * un constat qui n'est pas `gardable`, ni hors UCM. Seules exceptions hors UCM : Garder un genre de `GENRES_GARDES_TELS_QUELS`, dont la règle
 * n'existe qu'en structure libre (P58 3.3, 4.5, 5.3, 5.4, 9.3), un texte sans propriété de texte (C104, P57 2.3) et une propriété exposée (C105, P57 2.2), dont
 * les règles valent dans les deux structures.
 */
export function ignorerUnConstat(api: PortDIgnores, constat: Constat, portee: 'constat' | 'proposition' | 'garde', justification?: string): ResultatDIgnorer {
  const rangees = rangeesPourEcrire(api);
  if (rangees === null) return illisible(api);
  const refus = (motif: 'non-ucm' | 'limite' | 'sans-proposition' | 'justification-vide' | 'non-gardable'): ResultatDIgnorer => ({ ecrit: false, cles: rangees, motif });
  if (!documentEnUcmComplet(api.root) && !(portee === 'garde' && (GENRES_GARDES_TELS_QUELS.includes(constat.faits.genre) || constat.code === 'C104' || constat.code === 'C105'))) return refus('non-ucm');
  if (constat.limite) return refus('limite');
  if (portee === 'proposition' && !constatPorteUneProposition(constat)) return refus('sans-proposition');
  if (portee === 'garde') {
    if (constat.gardable !== true) return refus('non-gardable');
    return ranger(api, rangees.includes(constat.id) ? rangees : [...rangees, constat.id], { ...lireLesNotesDesIgnores(api), [constat.id]: { garde: true, date: new Date().toISOString() } });
  }
  const texte = typeof justification === 'string' ? justification.trim() : '';
  if (portee === 'constat' && !texte) return refus('justification-vide');
  const cle = portee === 'constat' ? constat.id : cleDeLaProposition(constat.id);
  const justifications = portee === 'constat' && texte ? { ...lireLesNotesDesIgnores(api), [cle]: { texte, date: new Date().toISOString() } } : undefined;
  return ranger(api, rangees.includes(cle) ? rangees : [...rangees, cle], justifications);
}

/** Retire l'identifiant du constat et sa proposition des clés rangées, avec sa note (justification ou marque « gardé ») : le constat revient à la prochaine analyse. */
export function nePlusIgnorer(api: PortDIgnores, idDuConstat: string): ResultatDIgnorer {
  const rangees = rangeesPourEcrire(api);
  if (rangees === null) return illisible(api);
  const justifications = { ...lireLesNotesDesIgnores(api) };
  // Hors UCM, seul un gardé se retire : il ne peut venir que du Garder d'un genre de `GENRES_GARDES_TELS_QUELS`, d'un C104 ou d'un C105.
  const note = justifications[idDuConstat];
  if (!documentEnUcmComplet(api.root) && !(note !== undefined && 'garde' in note)) return { ecrit: false, cles: rangees, motif: 'non-ucm' };
  const avaitUneJustification = Object.prototype.hasOwnProperty.call(justifications, idDuConstat);
  delete justifications[idDuConstat];
  return ranger(api, rangees.filter((cle) => cle !== idDuConstat && cle !== cleDeLaProposition(idDuConstat)), avaitUneJustification ? justifications : undefined);
}

/** Range le rôle avec sa justification : C82 ne le cite plus, dans aucune palette. Rien n'est écrit hors UCM ni sans justification. */
export function ignorerUnRole(api: PortDIgnores, role: VariableDuTheme, justification?: string): ResultatDIgnorer {
  const rangees = rangeesPourEcrire(api);
  if (rangees === null) return illisible(api);
  if (!documentEnUcmComplet(api.root)) return { ecrit: false, cles: rangees, motif: 'non-ucm' };
  const texte = typeof justification === 'string' ? justification.trim() : '';
  if (!texte) return { ecrit: false, cles: rangees, motif: 'justification-vide' };
  const cle = cleDUnRoleIgnore(role);
  return ranger(api, rangees.includes(cle) ? rangees : [...rangees, cle], { ...lireLesNotesDesIgnores(api), [cle]: { texte, date: new Date().toISOString() } });
}

/** Retire le rôle des clés rangées, avec sa justification : C82 le cite de nouveau à la prochaine lecture. */
export function retablirUnRole(api: PortDIgnores, role: VariableDuTheme): ResultatDIgnorer {
  const rangees = rangeesPourEcrire(api);
  if (rangees === null) return illisible(api);
  if (!documentEnUcmComplet(api.root)) return { ecrit: false, cles: rangees, motif: 'non-ucm' };
  const cle = cleDUnRoleIgnore(role);
  const justifications = { ...lireLesNotesDesIgnores(api) };
  const avaitUneJustification = Object.prototype.hasOwnProperty.call(justifications, cle);
  delete justifications[cle];
  return ranger(api, rangees.filter((rangee) => rangee !== cle), avaitUneJustification ? justifications : undefined);
}

function ranger(api: PortDIgnores, cles: string[], justifications?: NotesDesIgnores): ResultatDIgnorer {
  let justificationAvant: string | undefined;
  try {
    const inconnues = rangeesInconnues(api);
    if (justifications !== undefined) {
      justificationAvant = api.root.getSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.justificationsDesIgnores);
      api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.justificationsDesIgnores, JSON.stringify({ ...inconnues.notes, ...Object.fromEntries(Object.entries(justifications).map(([cle, note]) => [cle, inconnues.entiere(cle, note)])) }));
    }
    api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.ignorer, JSON.stringify([...cles, ...inconnues.cles]));
    return { ecrit: true, cles };
  } catch {
    // Figma ne fournit pas de transaction pour les deux clés partagées.
    if (justificationAvant !== undefined) {
      try { api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.justificationsDesIgnores, justificationAvant); } catch { /* Le refus de Figma reste rendu au demandeur. */ }
    }
    return { ecrit: false, cles: lireLesIgnores(api), motif: 'erreur' };
  }
}
