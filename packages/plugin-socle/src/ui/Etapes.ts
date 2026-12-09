/** Les étapes reçues d'une opération ; la dernière est en cours, les précédentes sont faites. */
import { creerIcone } from './Alerte';

export function creerEtapes(textes: readonly string[]): HTMLOListElement {
  const liste = document.createElement('ol');
  liste.className = 'etapes';
  textes.forEach((texte, rang) => {
    const ligne = document.createElement('li');
    const faite = rang < textes.length - 1;
    if (faite) ligne.className = 'faite';
    else ligne.className = 'en-cours';
    const rond = document.createElement('span');
    rond.className = 'rond';
    rond.setAttribute('aria-hidden', 'true');
    const libelle = document.createElement('span');
    libelle.textContent = texte;
    ligne.append(faite ? creerIcone('tenu') : rond, libelle);
    if (!faite) ligne.setAttribute('aria-current', 'step');
    liste.append(ligne);
  });
  return liste;
}
