/**
 * Un export de tokens sans aucun constat donne une feuille CSS : `ucm tokens css`
 * n'en refuse aucun. Les fichiers simulés sont tirés au hasard, graine fixe, avec
 * des noms choisis pour se rejoindre une fois normalisés.
 *
 * La commande se charge depuis `packages/cli` par un import dynamique : la
 * question porte sur le code que le repository consommateur exécute, et le
 * plugin n'a aucune dépendance vers la CLI.
 *
 * Une exception, écrite dans la spécification : un cycle d'alias qu'une
 * surcharge d'extension ferme. Le plugin ne le détecte pas, et un fichier
 * Enterprise réel dira si Figma l'accepte.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { refusDeLaCli } from './aides/acceptationDesTokens';
import { exportsDeTaille } from './aides/exportFiltreDeTaille';
import { alias, collection, exporterLeFichier, extension, rgba, variable } from './fichierDeVariables';

const NOMS_DE_COLLECTION = ['Color', 'color', 'Color Extensions', 'Color/Brand', 'Theme', 'Marque_B', 'Marque B', 'UCM/X', 'Espace'];
const MODES = [['Light', 'Dark'], ['Light', 'Dark', 'HC'], ['Mode 1'], ['A', 'B'], ['Base', 'Autre']];
const NOMS_D_EXTENSION = ['Marque B', 'marque-b', 'Sous marque', 'Brand/X', 'Client_1', 'Client 1', 'Base', 'e'];
const NOMS_DE_VARIABLE = ['surface', 'text', 'primary/500', 'Surface', 'x_y', 'x-y', 'extensions/a', 'fond'];

function tirage(graine: number) {
  let etat = graine;
  const suivant = () => {
    etat = (etat * 1103515245 + 12345) % 2147483648;
    return etat / 2147483648;
  };
  return { suivant, choisir: <T>(liste: T[]): T => liste[Math.floor(suivant() * liste.length)] };
}

/** Un fichier de variables : collections, extensions sur deux générations, alias du même type. */
function fichierAleatoire({ suivant, choisir }: ReturnType<typeof tirage>) {
  const collections: VariableCollection[] = [];
  const variables: Variable[] = [];
  const valeurDe = (type: 'FLOAT' | 'COLOR', exclue?: string): VariableValue => {
    const cibles = variables.filter((autre) => autre.resolvedType === type && autre.id !== exclue);
    if (cibles.length > 0 && suivant() < 0.35) return alias(choisir(cibles).id);
    return type === 'FLOAT' ? Math.floor(suivant() * 100) : rgba(suivant(), suivant(), suivant(), 1);
  };

  for (let rang = 0, nombre = 1 + Math.floor(suivant() * 3); rang < nombre; rang += 1) {
    const modes = choisir(MODES);
    const racine = collection(`c${rang}`, `${choisir(NOMS_DE_COLLECTION)}${rang === 0 ? '' : ` ${choisir(['', rang])}`}`.trim(), modes, choisir(modes));
    collections.push(racine);
    const locales: Variable[] = [];
    for (let position = 0, total = 1 + Math.floor(suivant() * 4); position < total; position += 1) {
      const type = suivant() < 0.8 ? 'FLOAT' : 'COLOR';
      const creee = variable(racine, `c${rang}v${position}`, choisir(NOMS_DE_VARIABLE), type, modes.map(() => valeurDe(type)));
      (racine as unknown as { variableIds: string[] }).variableIds.push(creee.id);
      locales.push(creee);
      variables.push(creee);
    }
    if (suivant() < 0.5) continue;
    const parentes: VariableCollection[] = [racine];
    for (let position = 0, total = 1 + Math.floor(suivant() * 3); position < total; position += 1) {
      const surcharges: Record<string, Record<string, VariableValue>> = {};
      for (const cible of locales.filter(() => suivant() < 0.5)) {
        const type = cible.resolvedType as 'FLOAT' | 'COLOR';
        surcharges[cible.id] = Object.fromEntries(modes.flatMap((_, mode) => (suivant() < 0.5 ? [[mode, valeurDe(type, cible.id)]] : [])));
      }
      const etendue = extension(`c${rang}e${position}`, choisir(NOMS_D_EXTENSION), choisir(parentes), racine, surcharges);
      collections.push(etendue);
      parentes.push(etendue);
    }
  }
  return { collections, variables, textStyles: [] };
}

test('un export de tokens sans constat donne une feuille CSS, sur 600 fichiers tirés au hasard', async () => {
  const hasard = tirage(7);
  let silencieux = 0;
  const refuses: string[] = [];
  for (let tour = 0; tour < 600; tour += 1) {
    const fichier = fichierAleatoire(hasard);
    const exporte = await exporterLeFichier({ fichier });
    if (exporte.warnings.length > 0) continue;
    silencieux += 1;

    for (const motif of await refusDeLaCli(JSON.parse(exporte.content))) {
      refuses.push(`fichier ${tour} (${fichier.collections.map(({ name }) => name).join(', ')}) : ${motif}`);
    }
  }
  assert.ok(silencieux > 80, `${silencieux} exports sans constat sur 600 : le tirage ne couvre plus le cas accepté`);
  assert.deepEqual(refuses, []);
});

/** P23, 1.10 : `ucm tokens css` accepte les exports filtrés de la fixture de 1.2, avec ou sans axe déclaré dans la configuration. */
test('fixture de taille : les exports filtrés ne reçoivent aucun refus de la CLI que l’export sans choix ne reçoive déjà', async () => {
  const { complet, filtres } = exportsDeTaille();
  const reference = await refusDeLaCli(complet.tokens);
  for (const filtre of filtres) {
    const refus = await refusDeLaCli(filtre.tokens);
    assert.deepEqual(refus.filter((motif) => !reference.includes(motif)), [], filtre.nom);
  }
});

test('fixture de taille : une configuration qui déclare un axe est acceptée sur chaque export filtré', async () => {
  const { complet, filtres } = exportsDeTaille();
  const modes = { theme: 'data-theme' };
  const reference = await refusDeLaCli(complet.tokens, modes);
  assert.equal(reference.some((motif) => motif.includes('modes.theme')), false);
  for (const filtre of filtres) {
    const refus = await refusDeLaCli(filtre.tokens, modes);
    assert.deepEqual(refus.filter((motif) => !reference.includes(motif)), [], filtre.nom);
  }
});

test('fixture de taille : la configuration d’un axe que l’export ne porte pas est refusée, celle d’un axe gardé ne l’est pas', async () => {
  const { filtres } = exportsDeTaille();
  // `design-system-v3` est une library à deux modes : elle n'est un axe que cochée.
  const sansLibrary = await refusDeLaCli(filtres[0].tokens, { 'design-system-v3': 'data-ds' });
  assert.ok(sansLibrary.some((motif) => motif.includes('modes.design-system-v3')), 'la library décochée ne déclare aucun axe');
  assert.deepEqual(await refusDeLaCli(filtres[1].tokens, { 'design-system-v3': 'data-ds' }), await refusDeLaCli(filtres[1].tokens));
});
