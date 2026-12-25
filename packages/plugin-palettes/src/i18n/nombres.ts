/**
 * Seule écriture des nombres des deux catalogues. Les arrondis restent ceux du moteur, qui écrit à la française ; seul le
 * séparateur décimal suit la langue, lu dans le registre.
 */
import { ecrireArrondi, ecrireContraste, ecrireSeuil } from 'ucm-couleur';
import { LANGUES, type Langue } from './langues';

const decimaleDe = (langue: Langue): string => LANGUES.find(({ code }) => code === langue)!.decimale;

const avecLaDecimale = (texte: string, langue: Langue): string => texte.replace(',', decimaleDe(langue));

export function arrondi(valeur: number, precision: number, langue: Langue): string {
  return avecLaDecimale(ecrireArrondi(valeur, precision), langue);
}

export function contraste(valeur: number, langue: Langue): string {
  return ecrireContraste(valeur, decimaleDe(langue));
}

/** Un seuil de contraste, sans arrondi : « 4,5:1 », ou « 4,5 » sans son rapport. */
export function seuil(valeur: number, langue: Langue, options: { readonly rapport?: boolean } = {}): string {
  return ecrireSeuil(valeur, { separateur: decimaleDe(langue), ...options });
}

/** Un nombre tel que le calcul le rend, sans arrondi : « 0,5 ». */
export function nombreBrut(valeur: number, langue: Langue): string {
  return String(valeur).replace('.', decimaleDe(langue));
}

/** Une borne d'un champ, avec un signe moins typographique : « −0,15 ». `signe` écrit aussi le plus. */
export function borne(valeur: number, langue: Langue, { decimales = 0, signe = false }: { readonly decimales?: number; readonly signe?: boolean } = {}): string {
  const marque = valeur < 0 ? '−' : signe && valeur > 0 ? '+' : '';
  return `${marque}${Math.abs(valeur).toFixed(decimales).replace('.', decimaleDe(langue))}`;
}

export function pluriel(nombre: number, langue: Langue): Intl.LDMLPluralRule {
  return new Intl.PluralRules(langue).select(nombre);
}
