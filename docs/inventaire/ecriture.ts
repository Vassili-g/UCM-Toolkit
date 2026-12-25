/** Ce que les trois générateurs de pages partagent : l'échappement du HTML, la lecture d'un gabarit et son remplissage. */
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const echapper = (texte: string): string => texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const avecCode = (texte: string): string => echapper(texte).replace(/`([^`]+)`/g, '<code>$1</code>');

/** Une donnée de script : le JSON ne ferme jamais la balise `script`. */
export const pourLeScript = (donnee: unknown): string => JSON.stringify(donnee).replace(/</g, '\\u003c');

/** Un fichier texte, en fins de ligne LF : la page générée ne dépend pas du poste. */
export const lire = (...morceaux: string[]): string => readFileSync(path.join(...morceaux), 'utf8').replace(/\r\n/g, '\n');

/** Le gabarit avec ses valeurs. Un trou sans valeur, ou une valeur sans trou, arrête la génération ; `generateur` est le fichier à corriger. */
export function remplirLeGabarit(gabarit: string, valeurs: Readonly<Record<string, string>>, generateur: string): string {
  const employes = new Set<string>();
  const page = gabarit.replace(/\{\{([\w-]+)\}\}/g, (_, nom: string) => {
    if (!(nom in valeurs)) throw new Error(`Le gabarit demande {{${nom}}}, que ${generateur} ne renseigne pas`);
    employes.add(nom);
    return valeurs[nom];
  });
  const inutiles = Object.keys(valeurs).filter((nom) => !employes.has(nom));
  if (inutiles.length > 0) throw new Error(`${generateur} renseigne ${inutiles.join(', ')} que le gabarit n'emploie pas`);
  return page;
}
