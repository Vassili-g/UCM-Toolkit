/** Les trois rangements de tokens de Carte pour les contrôles en structure libre. */
import type { CatalogueDeReference, ReleveDeComposant, VariableDuCatalogue } from '../../src/controles/index.js';
import { releveDeLIcone } from './c21Fixtures.js';

export const FORMES_LIBRES = ['A', 'B', 'C'] as const;
export type FormeLibre = typeof FORMES_LIBRES[number];
export const couleurLibre = (hexadecimal = '112233') => ({
  r: parseInt(hexadecimal.slice(0, 2), 16) / 255,
  g: parseInt(hexadecimal.slice(2, 4), 16) / 255,
  b: parseInt(hexadecimal.slice(4, 6), 16) / 255, a: 1,
});

export function structureLibre(forme: FormeLibre) {
  const releve: ReleveDeComposant = releveDeLIcone();
  releve.jeu = { cle: 'carte', id: 'jeu', nom: 'Carte' };
  releve.proprietes = [
    { nom: 'Ton', type: 'VARIANT', valeurs: ['Accent', 'Neutre'], defaut: 'Accent' },
    { nom: 'État', type: 'VARIANT', valeurs: ['Repos', 'Survol'], defaut: 'Repos' },
    { nom: 'Taille', type: 'VARIANT', valeurs: ['Petite', 'Grande'], defaut: 'Petite' },
  ];
  releve.variants = ['Accent', 'Neutre'].map((ton, rang) => {
    const racine = { ...releve.variants[rang].layers[0], id: `v${rang}`, nom: ton };
    return {
      id: racine.id, nom: ton, valeurs: { Ton: ton, État: 'Survol', Taille: 'Petite' }, modesEffectifs: {},
      layers: [racine, {
        ...racine, id: `fond${rang}`, nom: 'Fond', type: 'RECTANGLE', parent: racine.id,
        peintures: [{ champ: 'fills' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: couleurLibre() }],
      }],
    };
  });
  const collectionCouleur = forme === 'A' ? 'Couleurs' : forme === 'B' ? 'Tokens' : 'Carte';
  const collectionTaille = forme === 'A' ? 'Mesures' : collectionCouleur;
  const catalogue: CatalogueDeReference = {
    version: 1, architecture: 'libre', library: null,
    collections: [...new Set([collectionCouleur, collectionTaille, 'Autre'])].map((nom) => ({
      cle: nom, nom, role: null, etat: 'lue', modes: [{ id: 'clair', nom: 'Clair' }, { id: 'sombre', nom: 'Sombre' }],
    })), variables: [],
  };
  function couleur(cle: string, ton = 'accent', etat = 'survol', hexadecimal = '112233', dernier?: string): VariableDuCatalogue {
    const nom = forme === 'A' ? `composants/carte/${ton}/${etat}/${dernier ?? 'fond'}`
      : forme === 'B' ? `carte/plein/${ton}/${etat}/${dernier ?? 'bg'}` : `${ton}/${etat}/${dernier ?? 'Fill'}`;
    const valeur = { valeur: couleurLibre(hexadecimal) };
    const token: VariableDuCatalogue = { cle, nom, collection: collectionCouleur, type: 'COLOR', etat: 'presente', valeurs: { clair: valeur, sombre: valeur } };
    catalogue.variables.push(token);
    return token;
  }
  function taille(cle: string, valeur: number, cran = 'petite', dernier = 'radius'): VariableDuCatalogue {
    const nom = forme === 'A' ? `composant/carte/arrondi${cran}${dernier === 'radius' ? '' : `/${dernier}`}`
      : forme === 'B' ? `carte/taille/${cran}/${dernier}` : `${cran}/${dernier === 'radius' ? 'Radius' : dernier}`;
    const token: VariableDuCatalogue = { cle, nom, collection: collectionTaille, type: 'FLOAT', etat: 'presente', valeurs: { clair: { valeur }, sombre: { valeur } } };
    catalogue.variables.push(token);
    return token;
  }
  return { releve, catalogue, couleur, taille, layer: releve.variants[0].layers[1], variant: releve.variants[0] };
}
