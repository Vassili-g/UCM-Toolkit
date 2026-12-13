/** Le champ de formulaire du socle relie sa saisie à l'aide et à une erreur remplaçable. Les styles viennent de socle.css. */
export interface OptionsDeChamp {
  readonly nom: string;
  readonly valeur?: string;
  readonly etiquette: string;
  readonly type?: 'text' | 'password';
  readonly aide?: string;
  readonly erreur?: string;
  readonly desactive?: boolean;
}

export interface ChampUi {
  readonly element: HTMLLabelElement;
  readonly saisie: HTMLInputElement;
  /** Une erreur vide ou absente retire le message et son lien accessible. */
  poserErreur(erreur?: string): void;
  /** Remplace le texte d'aide ; un texte vide ou absent retire l'aide et son lien accessible. */
  poserAide(aide?: string): void;
}

let identifiant = 0;

/** Chaque saisie reçoit un identifiant unique ; l'erreur précède l'aide dans sa description accessible. */
export function creerChamp({ nom, valeur = '', etiquette, type = 'text', aide, erreur, desactive = false }: OptionsDeChamp): ChampUi {
  const element = document.createElement('label');
  element.className = 'field';
  const libelle = document.createElement('span');
  libelle.className = 'field-label';
  libelle.textContent = etiquette;
  const saisie = document.createElement('input');
  saisie.className = 'input';
  saisie.name = nom;
  saisie.value = valeur;
  saisie.type = type;
  saisie.disabled = desactive;
  saisie.id = `champ-${++identifiant}`;
  element.append(libelle, saisie);

  let aideDuChamp: HTMLParagraphElement | undefined;
  let erreurDuChamp: HTMLSpanElement | undefined;
  function relierLesDescriptions(): void {
    saisie.setAttribute('aria-invalid', String(Boolean(erreurDuChamp)));
    const descriptions = [erreurDuChamp?.id, aideDuChamp?.id].filter(Boolean).join(' ');
    if (descriptions) saisie.setAttribute('aria-describedby', descriptions);
    else saisie.removeAttribute('aria-describedby');
  }
  function poserAide(texte?: string): void {
    if (texte) {
      if (!aideDuChamp) {
        aideDuChamp = document.createElement('p');
        aideDuChamp.className = 'field-help';
        aideDuChamp.id = `${saisie.id}-aide`;
        element.insertBefore(aideDuChamp, erreurDuChamp ?? null);
      }
      aideDuChamp.textContent = texte;
    } else {
      aideDuChamp?.remove();
      aideDuChamp = undefined;
    }
    relierLesDescriptions();
  }
  function poserErreur(texte?: string): void {
    if (texte) {
      if (!erreurDuChamp) {
        erreurDuChamp = document.createElement('span');
        erreurDuChamp.className = 'field-error';
        erreurDuChamp.id = `${saisie.id}-erreur`;
        element.append(erreurDuChamp);
      }
      erreurDuChamp.textContent = texte;
    } else {
      erreurDuChamp?.remove();
      erreurDuChamp = undefined;
    }
    relierLesDescriptions();
  }
  poserAide(aide);
  poserErreur(erreur);
  return { element, saisie, poserErreur, poserAide };
}
