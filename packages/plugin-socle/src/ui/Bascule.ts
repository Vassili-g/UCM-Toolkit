/**
 * Un groupe de deux boutons dont un seul est pressé : le mode d'affichage d'une vue, un niveau de
 * réglage. Le groupe porte `role="group"` et chaque bouton `aria-pressed` ; les classes `.bascule` et
 * `.bascule-choix` viennent de `langage.css`. Un clic sur le choix déjà actif n'appelle rien.
 */

export interface ChoixDeBascule<T extends string> {
  readonly valeur: T;
  readonly libelle: string;
  readonly infobulle?: string;
}

export interface OptionsDeBascule<T extends string> {
  /** Le nom accessible du groupe. */
  readonly etiquette: string;
  readonly choix: readonly [ChoixDeBascule<T>, ChoixDeBascule<T>];
  /** Le choix pressé au départ ; sans lui, aucun bouton ne porte `aria-pressed` avant le premier `poser`. */
  readonly actif?: T;
  /** Reçoit le choix que le designer vient de prendre, jamais le choix déjà actif. */
  readonly auClic: (valeur: T) => void;
}

export interface BasculeUi<T extends string> {
  readonly element: HTMLDivElement;
  readonly boutons: ReadonlyMap<T, HTMLButtonElement>;
  /** Presse le bouton du choix reçu, sans appeler `auClic`. */
  poser(valeur: T): void;
}

export function creerBascule<T extends string>({ etiquette, choix, actif, auClic }: OptionsDeBascule<T>): BasculeUi<T> {
  const element = document.createElement('div');
  element.className = 'bascule';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', etiquette);

  let courant: T | undefined = actif;
  const boutons = new Map<T, HTMLButtonElement>();
  for (const { valeur, libelle, infobulle } of choix) {
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'bascule-choix';
    bouton.textContent = libelle;
    if (infobulle !== undefined) bouton.title = infobulle;
    bouton.addEventListener('click', () => {
      if (valeur === courant) return;
      auClic(valeur);
    });
    boutons.set(valeur, bouton);
    element.append(bouton);
  }

  function poser(valeur: T): void {
    courant = valeur;
    for (const [cle, bouton] of boutons) bouton.setAttribute('aria-pressed', String(cle === valeur));
  }
  if (actif !== undefined) poser(actif);

  return { element, boutons, poser };
}
