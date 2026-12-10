/**
 * Ce que les tests d’acceptation d’un export de tokens partagent : la
 * construction par Style Dictionary 5 et le refus de la CLI. Un fichier de
 * tokens que l’un accepte, l’autre l’accepte aussi.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import StyleDictionary from 'style-dictionary';
import { tokenCssVariable } from '@ucm-kit/core/format';
import { axesDeTokens, contextesDesAxes, indexerTokensDtcg } from '@ucm-kit/core/lecteurs';

/**
 * Le transform de durée que le groupe `css` standard ne porte pas.
 *
 * `time/seconds` filtre sur le type historique `time` et divise par mille :
 * une feuille `duration` traverse le groupe sans transform et sort en
 * `[object Object]`. Un consommateur doit donc enregistrer celui-ci, et la
 * configuration du Playground porte le même.
 */
StyleDictionary.registerTransform({
  name: 'duration/css',
  type: 'value',
  transitive: true,
  filter: (token) => token.$type === 'duration',
  transform: (token) => `${token.$value.value}${token.$value.unit}`,
});

/**
 * Le nom CSS de `FORMAT.md` (« Projeter un token en propriété personnalisée CSS ») : accents retirés, comme `tokenCssVariable`.
 * `name/kebab` du groupe `css` garde l'accent d'un chemin (`socle-partagé`), et sa propriété ne rejoindrait pas celle que
 * nomment la CLI et les lecteurs du kit.
 */
StyleDictionary.registerTransform({
  name: 'name/ucm',
  type: 'name',
  transform: (token) => tokenCssVariable(token.path.join('.')).slice(2),
});

StyleDictionary.registerTransformGroup({
  name: 'css-duree',
  transforms: StyleDictionary.hooks.transformGroups.css.map((nom) => (nom === 'name/kebab' ? 'name/ucm' : nom)).concat(['duration/css']),
});

/** Le CSS que Style Dictionary écrit pour ce contenu, ou l'erreur qui l'en empêche. */
export async function cssDeStyleDictionary(contenu: string): Promise<{ css: string | null; erreur: string | null }> {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'ucm-style-dictionary-'));
  // Style Dictionary lit `source` comme un motif glob : un antislash Windows y
  // serait un échappement.
  const posix = dossier.split(path.sep).join('/');
  try {
    fs.writeFileSync(path.join(dossier, 'tokens.json'), contenu);
    const style = new StyleDictionary({
      usesDtcg: true,
      log: { verbosity: 'silent', warnings: 'disabled' },
      source: [`${posix}/tokens.json`],
      platforms: {
        css: {
          transformGroup: 'css-duree',
          buildPath: `${posix}/css/`,
          files: [{ destination: 'tokens.css', format: 'css/variables', options: { outputReferences: true } }],
        },
      },
    });
    await style.buildAllPlatforms();
    return { css: fs.readFileSync(path.join(dossier, 'css', 'tokens.css'), 'utf8'), erreur: null };
  } catch (erreur) {
    return { css: null, erreur: erreur instanceof Error ? erreur.message : String(erreur) };
  } finally {
    fs.rmSync(dossier, { recursive: true, force: true });
  }
}

/** Les déclarations `--nom: valeur;` d'une feuille CSS, dans l'ordre. */
export function declarations(css: string): Map<string, string> {
  return new Map([...css.matchAll(/^\s*(--[A-Za-z0-9_-]+):\s*(.*?);\s*$/gm)].map((trouve) => [trouve[1], trouve[2]]));
}

/**
 * Les défauts du CSS au regard du fichier de tokens : propriété absente,
 * `[object Object]`, valeur vide, référence non résolue, `null` qu'aucune cible
 * absente n'explique.
 *
 * Style Dictionary ignore depuis sa version 5.4.4 toute clé qui contient
 * `__proto__` : ces feuilles ne sont pas attendues.
 */
export function defautsDuCss(css: string, tokens: unknown): string[] {
  const ecrites = declarations(css);
  const defauts: string[] = [];
  for (const [chemin, feuille] of indexerTokensDtcg(tokens) as Map<string, { $value: unknown }>) {
    if (chemin.split('.').some((segment) => segment.includes('__proto__'))) continue;
    const nom = tokenCssVariable(chemin);
    const valeur = ecrites.get(nom);
    if (valeur === undefined) {
      defauts.push(`${nom} : propriété absente`);
      continue;
    }
    if (valeur.includes('[object Object]')) defauts.push(`${nom} : [object Object]`);
    if (valeur.trim() === '') defauts.push(`${nom} : valeur vide`);
    if (/[{}]/.test(valeur)) defauts.push(`${nom} : référence non résolue ${valeur}`);
    if (valeur === 'null' && feuille.$value !== null) defauts.push(`${nom} : null`);
  }
  return defauts;
}


type FeuilleDesTokens = (document: unknown, options: { axes: unknown[]; attributs: Map<string, string> }) => { refus: string[] };
type AttributsDesAxes = (axes: unknown[], modes?: Record<string, string>) => { attributs: Map<string, string>; erreurs: string[] };

const COMMANDE = pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../cli/src/tokens-css.mjs')).href;

/**
 * Ce que `ucm tokens css` refuse dans ce document, sans le cycle d’alias que
 * seule une surcharge d’extension peut fermer : le plugin ne le détecte pas, et un
 * fichier Enterprise réel dira si Figma l’accepte. La commande se charge par un
 * import dynamique : la question porte sur le code que le repository consommateur
 * exécute, et le plugin n’a aucune dépendance vers la CLI. `modes` est la section `modes` de la
 * configuration du repository : un attribut HTML par axe.
 */
export async function refusDeLaCli(document: unknown, modes: Record<string, string> = {}): Promise<string[]> {
  const { attributsDesAxes, feuilleDesTokens } = await import(COMMANDE) as {
    attributsDesAxes: AttributsDesAxes;
    feuilleDesTokens: FeuilleDesTokens;
  };
  const { etat, axes, constats } = axesDeTokens(document);
  if (etat !== 'complet' && etat !== 'sans-modes') {
    return [`état ${etat} : ${constats.map(({ message }) => message).join(' ; ')}`];
  }
  const { attributs, erreurs } = attributsDesAxes(contextesDesAxes(document, axes), modes);
  return [...erreurs, ...feuilleDesTokens(document, { axes, attributs }).refus]
    .filter((motif) => !motif.startsWith("Cycle d'alias"));
}
