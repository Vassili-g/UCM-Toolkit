/** Les champs de calque et les scopes que Figma admet dans leur sélecteur de variables. */
import type { VariableDuCatalogue } from './catalogue.js';
import type { LayerLu, LiaisonLue } from './releve.js';
import type { CleDeChampDeStyle } from './styles.js';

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

const PORTEES_DE_STYLE: Readonly<Record<CleDeChampDeStyle, readonly string[]>> = {
  famille: ['FONT_FAMILY'], graisse: ['FONT_WEIGHT', 'FONT_STYLE'], taille: ['FONT_SIZE'], interligne: ['LINE_HEIGHT'], espacement: ['LETTER_SPACING'],
  'espacement-des-paragraphes': ['PARAGRAPH_SPACING'], 'retrait-des-paragraphes': ['PARAGRAPH_INDENT'],
  couleur: ['EFFECT_COLOR'], 'decalage-x': ['EFFECT_FLOAT'], 'decalage-y': ['EFFECT_FLOAT'], flou: ['EFFECT_FLOAT'], etalement: ['EFFECT_FLOAT'],
};

/** Le rang d'une variable pour un champ de style : 0 si son scope admet le champ, 1 pour tous les scopes ou aucun scope lu, 2 sinon. */
export function rangDeLaPorteeDeStyle(scopes: readonly string[] | undefined, cleDuChamp: CleDeChampDeStyle): 0 | 1 | 2 {
  if (scopes === undefined) return 1;
  if (PORTEES_DE_STYLE[cleDuChamp].some(attendue => scopes.includes(attendue))) return 0;
  return scopes.includes('ALL_SCOPES') ? 1 : 2;
}
