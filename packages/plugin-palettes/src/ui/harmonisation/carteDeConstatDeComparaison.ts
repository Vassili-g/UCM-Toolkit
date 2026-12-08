/**
 * Un constat de la carte Comparaison en carte commune : la tête vient du ton (une paire trop proche à corriger, « elles se distinguent »
 * tenu, la saturation et la luminosité en information). La phrase est la seule à nommer les palettes, chacune une fois, en mention de
 * palette : la carte n'a pas de ligne Où, car le chevron joint un objet large à un objet précis, pas deux palettes de même rang.
 * Les rangs impairs des segments d'une phrase sont des noms de palettes ; pour une paire, le rang 1 écrit « A et B ».
 */
import type { CarteDeConstat, Morceau, TypeDAlerte } from '@ucm-kit/core/referentiel';

import type { ConstatDeComparaison } from '../../harmonisation';
import { paletteCitee } from '../../i18n/objetsDeConstat';

const GRAVITE_DU_TON: Readonly<Record<ConstatDeComparaison['ton'], TypeDAlerte>> = { avertissement: 'corriger', succes: 'tenu', info: 'info' };

/** Les palettes que le constat nomme, par identifiant, dans l'ordre de sa phrase. */
function palettesDuConstat(constat: ConstatDeComparaison): readonly string[] {
  switch (constat.genre) {
    case 'paire':
    case 'separee': return constat.palettes;
    case 'distinctes': return [];
    case 'saturation': return [constat.terne, constat.vive];
    case 'luminosite': return [constat.palette];
  }
}

/** Les morceaux d'une phrase : le texte, et chaque nom de palette en mention. */
function morceauxDeLaPhrase(constat: ConstatDeComparaison, segments: readonly string[], nomDe: (id: string) => string): Morceau[] {
  const noms = palettesDuConstat(constat).map(nomDe);
  const paire = constat.genre === 'paire' || constat.genre === 'separee';
  return segments.flatMap((segment, rang): Morceau[] => {
    if (segment === '') return [];
    if (rang % 2 === 0) return [{ texte: segment }];
    if (!paire) return [{ mention: paletteCitee(segment) }];
    const [a, b] = noms as [string, string];
    return [{ mention: paletteCitee(a) }, { texte: segment.slice(a.length, segment.length - b.length) }, { mention: paletteCitee(b) }];
  });
}

export function carteDuConstatDeComparaison(constat: ConstatDeComparaison, segments: readonly string[], nomDe: (id: string) => string): CarteDeConstat {
  return {
    id: `comparaison-${constat.genre}`,
    tete: { gravite: GRAVITE_DU_TON[constat.ton] },
    ou: [],
    quoi: morceauxDeLaPhrase(constat, segments, nomDe),
  };
}
