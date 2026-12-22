/** Les règles rangées et la décision commune aux variables d'un dossier sans alias. */
import type { VariableDuCatalogue } from './catalogue.js';

/** Une règle cochée, avec les noms des collections et le type visé (`null` pour tous). */
export interface RegleDAlias {
  readonly source: string;
  readonly cible: string;
  readonly type: 'COLOR' | null;
  readonly modesDesDossiers?: readonly { dossier: string; mode: string }[];
  readonly dossiers?: readonly { dossier: string; choix: 'voulu' | 'signaler' }[];
}

/** La lecture écarte les champs invalides. Une seule règle reste par source, cible et type. */
export function lireLesReglesDAlias(brut: unknown): RegleDAlias[] {
  if (!Array.isArray(brut)) return [];
  const vues = new Set<string>();
  return brut.flatMap((entree: unknown): RegleDAlias[] => {
    if (!entree || typeof entree !== 'object') return [];
    const { source, cible, type, modesDesDossiers, dossiers } = entree as Record<string, unknown>;
    if (typeof source !== 'string' || source === '' || typeof cible !== 'string' || cible === '' || (type !== 'COLOR' && type !== null)) return [];
    const cle = JSON.stringify([source, cible, type]);
    if (vues.has(cle)) return [];
    vues.add(cle);
    const associations = Array.isArray(modesDesDossiers) ? modesDesDossiers.flatMap(a => a && typeof a === 'object' && typeof a.dossier === 'string' && a.dossier !== '' && typeof a.mode === 'string' && a.mode !== '' ? [{ dossier: a.dossier, mode: a.mode }] : []) : [];
    const reponses = new Map<string, NonNullable<RegleDAlias['dossiers']>[number]>();
    if (Array.isArray(dossiers)) for (const d of dossiers) {
      if (d && typeof d === 'object' && typeof d.dossier === 'string' && d.dossier !== '' && (d.choix === 'voulu' || d.choix === 'signaler')) reponses.set(d.dossier, { dossier: d.dossier, choix: d.choix });
    }
    return [{ source, cible, type, ...(Array.isArray(modesDesDossiers) ? { modesDesDossiers: associations } : {}),
      ...(Array.isArray(dossiers) ? { dossiers: [...reponses.values()].sort((a, b) => a.dossier.localeCompare(b.dossier)) } : {}) }];
  }).sort((a, b) => a.source.localeCompare(b.source) || a.cible.localeCompare(b.cible) || String(a.type).localeCompare(String(b.type)));
}

/** Le texte JSON trié que la Configuration range, vide sans règle cochée. */
export function texteDesReglesDAlias(regles: readonly RegleDAlias[]): string {
  const lues = lireLesReglesDAlias(regles);
  return lues.length === 0 ? '' : JSON.stringify(lues);
}

interface RegleRegroupee {
  source: string;
  type: RegleDAlias['type'];
  cibles: string[];
  associations?: { cible: string; dossier: string; mode: string }[];
  ciblesAutomatiques?: string[];
  dossiers?: NonNullable<RegleDAlias['dossiers']>[number][];
}

/** Réunit les cibles, les associations et les choix d'une même source et d'un même type. */
export function regrouperLesReglesDAlias(regles: readonly RegleDAlias[]): RegleRegroupee[] {
  const groupes = new Map<string, RegleRegroupee>();
  for (const { source, cible, type, modesDesDossiers, dossiers } of lireLesReglesDAlias(regles)) {
    const cle = JSON.stringify([source, type]);
    const groupe = groupes.get(cle) ?? { source, type, cibles: [] };
    groupe.cibles.push(cible);
    if (modesDesDossiers === undefined) { groupe.ciblesAutomatiques ??= []; groupe.ciblesAutomatiques.push(cible); }
    else { groupe.associations ??= []; groupe.associations.push(...modesDesDossiers.map(a => ({ ...a, cible }))); }
    if (dossiers) groupe.dossiers = [...new Map([...(groupe.dossiers ?? []), ...dossiers].map(d => [d.dossier, d])).values()];
    groupes.set(cle, groupe);
  }
  return [...groupes.values()];
}

/** Range un choix sur toutes les cibles de la source et du type. `null` retire ce choix. */
export function choisirUnDossier(regles: readonly RegleDAlias[], source: string, type: RegleDAlias['type'], dossier: string, choix: 'voulu' | 'signaler' | null): RegleDAlias[] {
  return lireLesReglesDAlias(regles.map(regle => {
    if (regle.source !== source || regle.type !== type) return regle;
    const { dossiers: precedents, ...reste } = regle;
    const dossiers = (precedents ?? []).filter(d => d.dossier !== dossier);
    if (choix !== null) dossiers.push({ dossier, choix });
    return { ...reste, ...(dossiers.length ? { dossiers } : {}) };
  }));
}

export interface VariableJugee {
  variable: VariableDuCatalogue;
  saisis: { id: string; nom: string }[];
  ailleurs: { id: string; nom: string }[];
  avecAlias: boolean;
}

export interface DossierHorsRegle {
  dossier: string;
  nombre: number;
  ailleurs: number;
  ailleursSur: number;
  choix?: 'voulu' | 'signaler';
  /** Une variable du dossier a un alias vers une cible : seulement sur un dossier déjà répondu, les candidats n'en ont aucun. */
  avecAlias?: true;
  cles: string[];
}

/** Les candidats sans alias se mesurent ensemble contre leur extérieur. Les réponses restent même sans candidat. */
export function releverLesDossiers(variables: readonly VariableJugee[], reponses: RegleDAlias['dossiers'] = []): DossierHorsRegle[] {
  const parDossier = new Map<string, VariableJugee[]>();
  for (const entree of variables) {
    const segments = entree.variable.nom.split('/');
    for (let rang = 1; rang < segments.length; rang++) {
      const dossier = segments.slice(0, rang).join('/');
      const membres = parDossier.get(dossier) ?? [];
      membres.push(entree);
      parDossier.set(dossier, membres);
    }
  }
  const candidats = [...parDossier].filter(([, membres]) => membres.length >= 3 && membres.every(v => !v.avecAlias)).map(([dossier]) => dossier);
  const racines = candidats.filter(dossier => !candidats.some(parent => dossier.startsWith(`${parent}/`)));
  const exclus = new Set(racines.flatMap(dossier => parDossier.get(dossier)!.map(v => v.variable.cle)));
  const exterieur = variables.filter(v => !exclus.has(v.variable.cle));
  const suit = (v: VariableJugee): boolean => v.saisis.length === 0 && v.ailleurs.length === 0;
  const choix = new Map(reponses.map(d => [d.dossier, d.choix]));
  // La réponse donnée sur un dossier vaut pour ses sous-dossiers : aucune seconde question ne s'y pose.
  const sansReponse = racines.filter(dossier => ![...choix.keys()].some(parent => dossier.startsWith(`${parent}/`)));
  const retenus = exterieur.length > 0 && exterieur.filter(suit).length / exterieur.length >= 0.75 ? sansReponse : [];
  return [...new Set([...retenus, ...choix.keys()])].sort().map(dossier => {
    const membres = parDossier.get(dossier) ?? [];
    const dehors = variables.filter(v => !exclus.has(v.variable.cle) && !v.variable.nom.startsWith(`${dossier}/`));
    return { dossier, nombre: membres.length, ailleurs: dehors.filter(v => v.avecAlias).length, ailleursSur: dehors.length,
      cles: membres.map(v => v.variable.cle), ...(choix.has(dossier) ? { choix: choix.get(dossier)! } : {}), ...(membres.some(v => v.avecAlias) ? { avecAlias: true as const } : {}) };
  });
}

/** Le choix le plus précis garde son effet quand un dossier parent devient candidat. */
export function dossierDeLaVariable(variable: VariableDuCatalogue, dossiers: readonly DossierHorsRegle[]): DossierHorsRegle | undefined {
  return dossiers.filter(d => variable.nom.startsWith(`${d.dossier}/`)).sort((a, b) => b.dossier.length - a.dossier.length)[0];
}
