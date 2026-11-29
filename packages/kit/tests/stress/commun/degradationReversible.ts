/** Journal des écritures des cas de stress, défaites en sens inverse sans appeler les contrôles. */
export class DegradationReversible {
  protected readonly journal: (() => void)[] = [];

  fixer<T extends object, K extends keyof T>(objet: T, cle: K, valeur: T[K]): void {
    const existait = Object.prototype.hasOwnProperty.call(objet, cle);
    const ancien = objet[cle];
    objet[cle] = valeur;
    this.journal.push(() => {
      if (existait) objet[cle] = ancien;
      else delete (objet as Record<PropertyKey, unknown>)[cle as PropertyKey];
    });
  }
  
  inserer<T>(liste: T[], element: T): void {
    liste.push(element);
    this.journal.push(() => { liste.splice(liste.lastIndexOf(element), 1); });
  }
  
  retirer<T>(liste: T[], element: T): void {
    const rang = liste.indexOf(element);
    if (rang < 0) throw new Error('retirer : élément absent');
    liste.splice(rang, 1);
    this.journal.push(() => { liste.splice(rang, 0, element); });
  }
  
  annuler(): void {
    for (let i = this.journal.length - 1; i >= 0; i--) this.journal[i]();
    this.journal.length = 0;
  }
}
