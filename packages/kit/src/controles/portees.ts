/** Les champs de calque et les scopes que Figma admet dans leur sélecteur de variables. */
import type { VariableDuCatalogue } from './catalogue.js';
import type { LayerLu, LiaisonLue } from './releve.js';

const TYPES_DE_FORME: ReadonlySet<string> = new Set(['RECTANGLE', 'ELLIPSE', 'POLYGON', 'STAR', 'VECTOR', 'LINE', 'BOOLEAN_OPERATION']);
const PORTEES_DE_TAILLE: Readonly<Record<string, string>> = {
  paddingLeft: 'GAP', paddingRight: 'GAP', paddingTop: 'GAP', paddingBottom: 'GAP', itemSpacing: 'GAP', counterAxisSpacing: 'GAP',
  cornerRadius: 'CORNER_RADIUS', topLeftRadius: 'CORNER_RADIUS', topRightRadius: 'CORNER_RADIUS', bottomLeftRadius: 'CORNER_RADIUS', bottomRightRadius: 'CORNER_RADIUS',
  width: 'WIDTH_HEIGHT', height: 'WIDTH_HEIGHT', minWidth: 'WIDTH_HEIGHT', maxWidth: 'WIDTH_HEIGHT', minHeight: 'WIDTH_HEIGHT', maxHeight: 'WIDTH_HEIGHT',
  strokeWeight: 'STROKE_FLOAT', strokeTopWeight: 'STROKE_FLOAT', strokeBottomWeight: 'STROKE_FLOAT', strokeLeftWeight: 'STROKE_FLOAT', strokeRightWeight: 'STROKE_FLOAT',
};
type ChampLu = Pick<LiaisonLue, 'champ' | 'surcharge' | 'plage'>;

/** Un champ absent de la table ne permet aucun filtrage par scope. */
export function porteeAttendue(layer: LayerLu, liaison: ChampLu): string | undefined {
  if (liaison.champ === 'strokes') return 'STROKE_COLOR';
  if (liaison.champ !== 'fills') return PORTEES_DE_TAILLE[liaison.champ];
  const type = liaison.surcharge?.type ?? layer.type;
  if (type === 'TEXT' || liaison.plage) return 'TEXT_FILL';
  return TYPES_DE_FORME.has(type) ? 'SHAPE_FILL' : 'FRAME_FILL';
}

/** ALL_FILLS vaut pour les trois remplissages ; ALL_SCOPES vaut pour chaque champ. */
export function porteeCompatible(scopes: readonly string[], attendue: string): boolean {
  return scopes.includes('ALL_SCOPES') || scopes.includes(attendue)
    || (['FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL'].includes(attendue) && scopes.includes('ALL_FILLS'));
}

/** Un scope inconnu conserve le candidat ; une liste connue vide l'écarte pour un champ connu. */
export function scopeAdmetLeChamp(variable: VariableDuCatalogue, layer: LayerLu, liaison: ChampLu): boolean {
  const attendue = porteeAttendue(layer, liaison);
  return attendue === undefined || variable.scopes === undefined || porteeCompatible(variable.scopes, attendue);
}
