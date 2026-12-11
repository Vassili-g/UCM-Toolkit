/** Sonde séparée de la lecture de production, sur les mêmes cibles distantes, après leur découverte. */
import { aliasCites, type LectureDesVariables } from '../tokens/exportTokens';
import { maintenant } from './mesures';

/** Les durées de relecture incluent les caches de Figma. Aucun identifiant ne sort de la sonde. */
export async function mesurerLaLecture(lecture: LectureDesVariables, api = figma.variables) {
  const bilan: Record<string, { appels: number; dureeMs: number; erreurs: number }> = {};
  async function appeler<T>(nom: string, calcul: () => Promise<T>): Promise<T | undefined> {
    const mesure = bilan[nom] ??= { appels: 0, dureeMs: 0, erreurs: 0 };
    mesure.appels++;
    const debut = maintenant();
    try { return await calcul(); }
    catch { mesure.erreurs++; return undefined; }
    finally { mesure.dureeMs += maintenant() - debut; }
  }
  const collections = await appeler('getLocalVariableCollectionsAsync', () => api.getLocalVariableCollectionsAsync());
  const variables = await appeler('getLocalVariablesAsync', () => api.getLocalVariablesAsync());
  for (const nom of ['getVariableByIdAsync', 'getVariableCollectionByIdAsync']) bilan[nom] = { appels: 0, dureeMs: 0, erreurs: 0 };
  const cibles = new Set([...lecture.variablesDistantes.map(v => v.id), ...lecture.variablesIllisibles]);
  const relever = (valeurs: Record<string, VariableValue>) => {
    for (const valeur of Object.values(valeurs)) for (const alias of aliasCites(valeur)) cibles.add(alias.id);
  };
  for (const v of [...variables ?? [], ...lecture.variablesDistantes]) relever(v.valuesByMode);
  for (const c of [...collections ?? [], ...lecture.collectionsDistantes]) if (c.isExtension === true) {
    for (const valeurs of Object.values((c as unknown as ExtendedVariableCollection).variableOverrides)) relever(valeurs);
  }
  const locales = new Set((variables ?? []).map(v => v.id));
  for (const id of cibles) {
    if (locales.has(id) && !lecture.variablesDistantes.some(v => v.id === id)) continue;
    await appeler('getVariableByIdAsync', () => api.getVariableByIdAsync(id));
  }
  for (const id of new Set([...lecture.collectionsDistantes.map(c => c.id), ...lecture.collectionsDistantesIllisibles])) {
    await appeler('getVariableCollectionByIdAsync', () => api.getVariableCollectionByIdAsync(id));
  }
  const debut = maintenant();
  let valeurs = 0;
  let octetsJson = 0;
  // La sérialisation force la lecture des valeurs imbriquées de l'hôte sans garder leur contenu.
  const hotes = new Map([...variables ?? [], ...lecture.variablesDistantes].map(v => [v.id, v]));
  for (const variable of hotes.values()) for (const valeur of Object.values(variable.valuesByMode)) {
    valeurs++;
    octetsJson += JSON.stringify(valeur).length;
  }
  return { ...bilan, valuesByMode: { valeurs, caracteresJson: octetsJson, dureeMs: maintenant() - debut }, methode: 'relecture-des-cibles-decouvertes' };
}
