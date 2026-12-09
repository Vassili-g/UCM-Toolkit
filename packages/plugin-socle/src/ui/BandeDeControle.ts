/** Une bande tenue ou une bande ouverte sur le constat de son contrôle. */
import { creerBande, creerBandeTenue } from './Bande';
import { creerIcone } from './Alerte';

export function creerControles(titre: string, bandes: readonly HTMLElement[]): HTMLElement {
  const groupe = document.createElement('section');
  groupe.className = 'controles';
  const libelle = document.createElement('p');
  libelle.className = 'controles-titre';
  libelle.textContent = titre;
  groupe.append(libelle, ...bandes);
  return groupe;
}

export function creerBandeDeControle(signe: HTMLElement, titre: string, etat: 'tenu' | 'bloquant' | 'verifier', alerte?: HTMLElement, nombre?: number): HTMLElement {
  if (etat === 'tenu') return creerBandeTenue(signe, titre, `${titre}, tenu`);
  const bloc = document.createElement('div');
  const corps = document.createElement('div');
  corps.className = 'ouvert';
  if (alerte) corps.append(alerte);
  let ouverte = true;
  function rendre() {
    const bande = creerBande({ signe, libelle: titre, nombre: nombre ?? 0, ouverte }, (valeur) => {
      ouverte = valeur;
      rendre();
    });
    const compte = bande.querySelector('.nombre')!;
    compte.replaceChildren(creerIcone(etat));
    if (nombre !== undefined) compte.append(String(nombre));
    corps.hidden = !ouverte;
    bloc.replaceChildren(bande, corps);
  }
  rendre();
  return bloc;
}
