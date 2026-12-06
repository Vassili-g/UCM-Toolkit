import { atelierDEcriture } from './figmaDeTest';
import { creerPortDeRegles } from '../src/ecriture/noms';
export { atelierDEcriture };
export const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
export const variable = (id: string, name: string, valuesByMode: Record<string, unknown>, collection = 'theme') =>
  ({ id, key: `k-${id}`, name, valuesByMode, collection });
export const stockageDe = (atelier: ReturnType<typeof atelierDEcriture>) => creerPortDeRegles(atelier.api as any);
