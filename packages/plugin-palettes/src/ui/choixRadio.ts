/** Construit une ligne radio avec son nom et son détail traduit. */
export function creerChoixRadio(options: {
  readonly groupe: string;
  readonly valeur: string;
  readonly contenu: readonly (Node | string)[];
  readonly selectionne: boolean;
  readonly auChangement: () => void;
  readonly lierLeDetail: (element: HTMLElement) => void;
}): HTMLLabelElement {
  const ligne = document.createElement('label');
  ligne.className = 'choix';
  const radio = document.createElement('input');
  radio.type = 'radio';
  radio.name = options.groupe;
  radio.value = options.valeur;
  radio.checked = options.selectionne;
  radio.addEventListener('change', options.auChangement);
  const nom = document.createElement('span');
  nom.className = 'choix-nom';
  nom.append(...options.contenu);
  const compte = document.createElement('span');
  compte.className = 'ligne-secondaire';
  options.lierLeDetail(compte);
  ligne.append(radio, nom, compte);
  return ligne;
}
