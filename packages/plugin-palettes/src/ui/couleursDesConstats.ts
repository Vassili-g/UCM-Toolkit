/**
 * Les couleurs des palettes qu'un constat cite. Les phrases et les constructeurs de constats ne connaissent que le nom d'une palette :
 * la carte les colore au dernier moment, par le nom, avec la rampe de la recette que l'interface montre (point du cran 500, fond, encre
 * à 4,5:1, par `mentionDePalette` du kit). Un nom que la recette ne porte pas garde une mention neutre.
 */
import { mentionDePalette, type CarteDeConstat, type EncartDeCarte, type Mention, type Morceau } from '@ucm-kit/core/referentiel';
import { intensitesDe, rampeDe, rampesDe, type Palette, type Profil, type Recette } from 'ucm-couleur';

/** La rampe d'une palette nommée, du plus clair au plus foncé, en Light ; `intensite` absent : Vivid, sinon l'intensité unique. */
export type RampeDePalette = (nom: string, intensite: 'Soft' | 'Vivid' | undefined) => readonly string[] | undefined;

/** La rampe en hexadécimal d'une palette de la recette, pour une intensité. */
export function rampeDeLaPalette(recette: Recette, palette: Palette, intensite?: Profil): string[] {
  const intensites = intensitesDe(palette);
  const choisie = intensite !== undefined && intensites.includes(intensite) ? intensite : intensites.includes('vivid') ? 'vivid' : 'unique';
  return rampeDe(rampesDe(recette, palette), choisie).light.map((cran) => cran.hexa.toLowerCase());
}

/** Les rampes d'une recette, cherchées par le nom que `nomDe` donne à chaque palette. */
export function rampeDeLaRecette(recette: Recette | null, nomDe: (palette: Palette) => string): RampeDePalette {
  return (nom, intensite) => {
    const palette = recette?.palettes.find((candidate) => nomDe(candidate) === nom);
    if (!recette || !palette) return undefined;
    return rampeDeLaPalette(recette, palette, intensite === undefined ? undefined : intensite === 'Soft' ? 'soft' : 'vivid');
  };
}

/** Une mention de palette neutre reçoit ses couleurs ; toute autre mention reste telle quelle. */
export function colorierLaMention(mention: Mention, rampe: RampeDePalette): Mention {
  if (mention.sorte !== 'palette' || mention.couleurs !== undefined) return mention;
  const nom = mention.segments[0]?.texte;
  const intensite = mention.segments[1]?.texte;
  if (nom === undefined) return mention;
  const choisie = intensite === 'Soft' || intensite === 'Vivid' ? intensite : undefined;
  const couleurs = rampe(nom, choisie);
  return couleurs === undefined ? mention : mentionDePalette(nom, { rampe: couleurs, ...(choisie === undefined ? {} : { intensite: choisie }) });
}

const colorierLesMorceaux = (morceaux: readonly Morceau[] | undefined, rampe: RampeDePalette): Morceau[] | undefined =>
  morceaux?.map((morceau) => ('mention' in morceau ? { mention: colorierLaMention(morceau.mention, rampe) } : morceau));

function colorierL(encart: EncartDeCarte | undefined, rampe: RampeDePalette): EncartDeCarte | undefined {
  if (encart?.forme === 'mesure') return { ...encart, lignes: encart.lignes.map((ligne) => ({ ...ligne, gauche: colorierLaMention(ligne.gauche, rampe) })) };
  if (encart?.forme === 'liste') return { ...encart, lignes: encart.lignes.map((ligne) => colorierLesMorceaux(ligne, rampe)!) };
  return encart;
}

/** La carte dont chaque palette citée, dans la ligne Où, la phrase et l'encart, porte ses couleurs. */
export function colorierLaCarte(carte: CarteDeConstat, rampe: RampeDePalette): CarteDeConstat {
  const encart = colorierL(carte.encart, rampe);
  const quoi = colorierLesMorceaux(carte.quoi, rampe);
  const geste = colorierLesMorceaux(carte.geste, rampe);
  return {
    ...carte,
    ou: carte.ou.map((mention) => colorierLaMention(mention, rampe)),
    ...(quoi === undefined ? {} : { quoi }),
    ...(geste === undefined ? {} : { geste }),
    ...(encart === undefined ? {} : { encart }),
  };
}
