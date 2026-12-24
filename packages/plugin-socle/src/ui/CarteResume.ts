/** La carte résumé d'un composant ; les chiffres et les textes viennent du plugin. */
import { creerSigne, creerSvgDuSigne } from './Signe';

export interface DescriptionDeResume {
  nom: string;
  genre: string;
  signe: string;
  /** `null` : le chiffre n'est pas encore connu, une place grise le remplace. `provisoire` : le dernier chiffre connu, en attente de sa confirmation. */
  chiffres: readonly { libelle: string; valeur: number | null; provisoire?: boolean }[];
  chemin?: string;
}

/** Le dossier reste gris, le fichier prend le poids du texte. */
export function creerCheminDeFichier(chemin: string): HTMLElement {
  const ligne = document.createElement('p');
  ligne.className = 'cc-chemin';
  const texte = document.createElement('span');
  const fichier = document.createElement('b');
  const rang = chemin.lastIndexOf('/') + 1;
  fichier.textContent = chemin.slice(rang);
  texte.append(chemin.slice(0, rang), fichier);
  ligne.append(creerSvgDuSigne('fichier', 12), texte);
  ligne.title = chemin;
  return ligne;
}

export function creerCarteResume({ nom, genre, signe, chiffres, chemin }: DescriptionDeResume): HTMLElement {
  const carte = document.createElement('section');
  carte.className = 'carte-composant';
  const tete = document.createElement('div');
  tete.className = 'cc-tete';
  const textes = document.createElement('div');
  const titre = document.createElement('h2');
  titre.textContent = nom;
  titre.title = nom;
  const sous = document.createElement('p');
  sous.className = 'cc-sous';
  sous.textContent = genre;
  textes.append(titre, sous);
  tete.append(creerSigne(signe, { taille: 24 }), textes);
  const nombres = document.createElement('dl');
  nombres.className = 'cc-chiffres';
  for (const chiffre of chiffres) {
    const bloc = document.createElement('div');
    const etiquette = document.createElement('dt');
    etiquette.textContent = chiffre.libelle;
    const valeur = document.createElement('dd');
    if (chiffre.valeur === null) {
      const attente = document.createElement('span');
      attente.className = 'valeur-attente';
      valeur.append(attente);
    } else valeur.textContent = String(chiffre.valeur);
    if (chiffre.provisoire) valeur.className = 'provisoire';
    if (chiffre.valeur === null || chiffre.provisoire) valeur.setAttribute('aria-busy', 'true');
    bloc.append(etiquette, valeur);
    nombres.append(bloc);
  }
  carte.append(tete);
  if (chiffres.length) carte.append(nombres);
  if (chemin !== undefined) carte.append(creerCheminDeFichier(chemin));
  return carte;
}
