/** Relevé inventé d'une `Jauge` : une variante, un calque lié au token donné. Partagé par les tests de tailles du kit et d'Architect. */
import type { ReleveDeComposant } from '../../src/controles/index.js';

const lecture = { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] };

export function jauge(nomDuToken: string, axe = 'Small', champ = 'width'): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'jauge', id: 'jauge', nom: 'Jauge' },
    proprietes: [{ nom: 'Size', type: 'VARIANT', valeurs: [axe], defaut: axe }],
    variants: [{ id: 'v', nom: `Size=${axe}`, valeurs: { Size: axe }, modesEffectifs: {}, layers: [{
      id: 'racine', nom: 'Cadre', type: 'FRAME', parent: null, visible: true, opacite: 1,
      dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 }, peintures: [], valeursEnDur: [],
      liaisons: [{ champ, porteur: 'racine', variable: { id: 't', cle: 't', nom: nomDuToken, collection: 'components', distante: true } }],
    }] }],
    lecture, espaceDeCouleur: 'srgb',
  };
}
