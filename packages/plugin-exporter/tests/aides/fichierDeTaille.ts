/** Fichier inventé de 3 000 variables locales, avec une library séparée pour les futures lectures filtrées. */
import {
  alias, collection, collectionDistante, extension, rgba, textStyle, variable, variableDistante,
} from '../fichierDeVariables';
import type { FichierDeVariables } from '../fichierDeVariables';

type Comptes = {
  parCollection: Record<string, number>;
  parMode: Record<string, number>;
  parType: Record<string, number>;
  alias: number;
  /** Occurrences d'alias dont la cible porte elle-même au moins un alias. */
  chaines: number;
  variablesDistantes: number;
};

const types: VariableResolvedDataType[] = ['COLOR', 'FLOAT', 'FLOAT', 'STRING', 'STRING', 'BOOLEAN', 'EASING', 'EASING', 'TIMING', 'COLOR'];
const dossiers = ['color', 'dimensions', 'opacity', 'fontweight', 'fontfamily', 'flags', 'easing', 'easing', 'timing', 'surface'];
const cibleIllisibleId = 'VariableID:library-illisible/0';

function scopesDuRang(rang: number): VariableScope[] {
  if (rang % 10 === 1) return ['WIDTH_HEIGHT'];
  if (rang % 10 === 4) return ['FONT_FAMILY'];
  return ['ALL_SCOPES'];
}

function valeurLitterale(rang: number, mode: number): VariableValue {
  switch (rang % 10) {
    case 0: case 9: return rgba((rang % 251) / 250, mode / 5, 0.4, 1);
    case 1: return rang + mode;
    case 2: return 50;
    case 3: return 'Bold';
    case 4: return 'Police inventée';
    case 5: return mode % 2 === 0;
    case 6: return { type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1: 0.4, y1: 0, x2: 0.2, y2: 1 } } as MotionEasing;
    case 7: return { type: 'HOLD' } as MotionEasing;
    default: return 0.2 + mode / 10;
  }
}

/**
 * Reconstruit les objets à chaque appel et annonce les comptes au fil de leur construction. `parCollection` (600 par
 * défaut, au moins 60 : les rangs cités par les alias et les styles de texte vont jusqu'à 59) réduit le fichier
 * pour les tests qui en construisent des centaines.
 */
export function fichierDeTaille({ cibleIllisible = false, parCollection = 600 }: { cibleIllisible?: boolean; parCollection?: number } = {}) {
  const collections = [
    collection('primitives', 'primitives', ['clair', 'sombre', 'contraste', 'doux', 'vif']),
    collection('brands', 'brands', ['clair', 'sombre']),
    collection('theme', 'theme', ['clair', 'sombre', 'contraste', 'doux']),
    collection('layout', 'layout', ['clair']),
    collection('components', 'components', ['clair']),
  ];
  const collectionsDistantes = [
    collectionDistante('library-socle', 'Socle partagé', ['clair'], 'socle-partage-key'),
    collectionDistante('library-system', 'design-system-v3', ['clair', 'sombre'], 'design-system-v3-key'),
  ];
  const chaineLibrary = ['VariableID:library-chaine/0', 'VariableID:library-chaine/1', 'VariableID:library-chaine/2'];
  const comptes: Comptes = {
    parCollection: {}, parMode: {}, parType: {}, alias: 0, chaines: 0, variablesDistantes: 13,
  };
  const portentUnAlias = new Set(chaineLibrary.slice(0, 2));
  function reference(id: string): VariableAlias {
    comptes.alias++;
    if (portentUnAlias.has(id)) comptes.chaines++;
    return alias(id);
  }
  function compter(proprietaire: VariableCollection, nombre: number, repartition: Record<string, number>) {
    comptes.parCollection[proprietaire.id] = nombre;
    for (const mode of proprietaire.modes) comptes.parMode[mode.modeId] = nombre;
    for (const [type, total] of Object.entries(repartition)) {
      comptes.parType[type] = (comptes.parType[type] ?? 0) + total;
    }
  }
  compter(collectionsDistantes[0], 3, { COLOR: 3 });
  compter(collectionsDistantes[1], 10, { COLOR: 2, FLOAT: 2, STRING: 2, BOOLEAN: 1, EASING: 2, TIMING: 1 });
  const variablesDistantes = chaineLibrary.map((id, rang) => variableDistante(
    collectionsDistantes[0], id, `color/chaine-${rang}`, 'COLOR',
    [rang < 2 ? reference(chaineLibrary[rang + 1]) : rgba(0.2, 0.4, 0.6, 1)], `library-chaine-key-${rang}`,
  ));
  for (let rang = 0; rang < 10; rang++) {
    variablesDistantes.push(variableDistante(
      collectionsDistantes[1], `VariableID:library-system/${rang}`, `${dossiers[rang]}/valeur-${rang}`, types[rang],
      [valeurLitterale(rang, 0), valeurLitterale(rang, 1)], `library-system-key-${rang}`, scopesDuRang(rang),
    ));
  }
  const variables: Variable[] = [];
  collections.forEach((proprietaire, indexCollection) => {
    const cinquieme = parCollection / 5;
    compter(proprietaire, parCollection, { COLOR: cinquieme, FLOAT: cinquieme, STRING: cinquieme, BOOLEAN: cinquieme / 2, EASING: cinquieme, TIMING: cinquieme / 2 });
    for (let rang = 0; rang < parCollection; rang++) {
      const id = `${proprietaire.id}-${rang}`;
      let porteUnAlias = false;
      const valeurs = proprietaire.modes.map((_mode, indexMode): VariableValue => {
        let cible: string | undefined;
        if (proprietaire.id === 'theme' && rang === 0) cible = chaineLibrary[0];
        else if (proprietaire.id === 'theme' && rang >= 10 && rang < 20) cible = `VariableID:library-system/${rang - 10}`;
        else if (cibleIllisible && proprietaire.id === 'components' && rang === 20) cible = cibleIllisibleId;
        else if (proprietaire.id === 'brands' && rang === 30 && indexMode === 1) cible = 'primitives-30';
        else if (indexCollection > 0 && rang >= 40) cible = `${collections[indexCollection - 1].id}-${rang}`;
        if (cible) {
          porteUnAlias = true;
          return reference(cible);
        }
        if (rang % 10 === 9) {
          porteUnAlias = true;
          return { color: reference(`${proprietaire.id}-0`), opacity: reference(`${proprietaire.id}-2`) } as unknown as VariableValue;
        }
        return valeurLitterale(rang, indexMode);
      });
      const nom = proprietaire.id === 'primitives' && (rang === 20 || rang === 30)
        ? 'color/collision' : `${dossiers[rang % 10]}/valeur-${rang}`;
      variables.push(variable(proprietaire, id, nom, types[rang % 10], valeurs, scopesDuRang(rang)));
      if (porteUnAlias) portentUnAlias.add(id);
    }
  });
  const etendue = extension('theme-etendu', 'theme doux', collections[2], collections[2], {
    'theme-0': { '0': rgba(0.6, 0.3, 0.1, 1) },
  });
  const descendante = extension('theme-descendant', 'theme vif', etendue, collections[2], {
    'theme-0': { '1': rgba(0.1, 0.3, 0.6, 1) },
  });
  // Les comptes portent les valeurs des variables ; les surcharges ne créent aucune variable ni aucun mode propre à une variable.
  const fichier: FichierDeVariables = {
    collections: [...collections, etendue, descendante], variables,
    textStyles: [
      textStyle('components/titre', { fontFamily: alias('components-44'), fontWeight: alias('components-43') }),
      textStyle('theme/corps', { fontFamily: alias('theme-4'), fontWeight: alias('theme-3') }),
    ],
  };
  return { fichier, collectionsDistantes, variablesDistantes, comptes, chaineLibrary, cibleIllisibleId };
}
