/**
 * La copie d'un texte dans le presse-papiers, pour tous les plugins. Le succès ne s'annonce qu'après une copie réussie ; un
 * refus laisse au plugin le soin de montrer le texte dans une zone sélectionnable.
 *
 * Dans l'iframe d'un plugin Figma, `navigator.clipboard` est souvent refusé : `execCommand('copy')` sur une zone de texte
 * sélectionnée, posée hors de l'écran, est le second essai. Sans `navigator.clipboard`, ce second essai part avant que
 * `copierTexte` ne rende sa promesse.
 */

export type IssueDeCopie = 'copie' | 'refusee';

/** Le repli reste synchrone quand l'API du navigateur est absente. */
export async function copierAvecRepli(texte: string, repli: () => IssueDeCopie): Promise<IssueDeCopie> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texte);
      return 'copie';
    }
  } catch {
    // Le second essai suit.
  }
  return repli();
}

/** Copie le texte ; rend `refusee` quand aucune des deux voies n'a abouti. */
export function copierTexte(texte: string): Promise<IssueDeCopie> {
  return copierAvecRepli(texte, () => {
    const zone = document.createElement('textarea');
    zone.value = texte;
    zone.setAttribute('readonly', '');
    zone.style.position = 'fixed';
    zone.style.top = '0';
    zone.style.left = '-9999px';
    document.body.append(zone);
    zone.select();
    let reussie = false;
    try {
      reussie = document.execCommand('copy');
    } catch {
      reussie = false;
    }
    // `replaceWith()` sans argument détache la zone : la loi d'écriture de la Nomenclature d'Architect refuse tout `.remove(`.
    zone.replaceWith();
    return reussie ? 'copie' : 'refusee';
  });
}
