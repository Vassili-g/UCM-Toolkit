/** Une bande en cours, une bande tenue ou une bande ouverte sur le constat de son contrôle. */
import { creerBande, creerBandeEnCours, creerBandeTenue } from './Bande';
import { creerChargeur } from './Publication';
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

export function creerBandeDeControle(signe: HTMLElement, titre: string, etat: 'en-cours' | 'tenu' | 'bloquant' | 'verifier', alerte?: HTMLElement, nombre?: number): HTMLElement {
  if (etat === 'en-cours') {
    const bande = creerBandeEnCours(signe, titre);
    bande.append(creerChargeur());
    return bande;
  }
  if (etat === 'tenu') return creerBandeTenue(signe, titre, `${titre}, tenu`);
  const bloc = document.createElement('div');
  const corps = document.createElement('div');
  corps.className = 'ouvert';
  if (alerte) corps.append(alerte);
  const ton = etat;
  let ouverte = true;
  function rendre() {
    const bande = creerBande({ signe, libelle: titre, nombre: nombre ?? 0, ouverte }, (valeur) => {
      ouverte = valeur;
      rendre();
    });
    const compte = bande.querySelector('.nombre')!;
    compte.replaceChildren(creerIcone(ton));
    if (nombre !== undefined) compte.append(String(nombre));
    corps.hidden = !ouverte;
    bloc.replaceChildren(bande, corps);
  }
  rendre();
  return bloc;
}
