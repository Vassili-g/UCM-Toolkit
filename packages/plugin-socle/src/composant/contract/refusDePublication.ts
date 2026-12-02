/** Les refus de publication d'une pièce et des identifiants confondus. */
import { estUnePieceInterne } from './imbriques';

/** Le caractère lu sur le nom, que `estUnePieceInterne` a déjà reconnu comme préfixe. */
const NOM_DU_CARACTERE: Readonly<Record<string, string>> = { '.': 'un point', '_': 'un tiret bas' };

export function refusDePieceSeule(nom: string): string | null {
  if (!estUnePieceInterne(nom)) return null;
  const debut = NOM_DU_CARACTERE[nom.trimStart()[0]] ?? 'un préfixe réservé';
  return `« ${nom} » est un composant interne\nSon nom commence par ${debut}. Il s'exporte avec le composant contenant. Sélectionnez le composant contenant, puis exportez-le.`;
}

export function refusDIdentifiantsConfondus(premier: string, second: string, identifiant: string): string {
  return `Deux composants auraient le même nom dans le code\nL'export est bloqué. « ${premier} » et « ${second} » donneraient le même nom dans le code : « ${identifiant} ». Renommez l'un des deux dans Figma, puis exportez de nouveau.`;
}
