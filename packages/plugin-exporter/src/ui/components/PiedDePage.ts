/**
 * Le pied de page : la version de schéma que ce bundle produit, et la durée de
 * la dernière analyse, dépliable étape par étape.
 */
import type { TraceDeMesure } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { TEXTES } from '../textes';

export interface PiedDePageUi {
  element: HTMLElement;
  afficherVersion(version: string): void;
  afficherMesure(trace: TraceDeMesure): void;
}

/** « 850 ms » sous la seconde, « 4,2 s » au-delà. */
export function duree(ms: number): string {
  return TEXTES.pied.duree(ms);
}

/** Copie un texte sans l'API du presse-papiers, que l'iframe d'un plugin peut refuser. */
function copier(texte: string): void {
  const zone = document.createElement('textarea');
  zone.value = texte;
  zone.setAttribute('readonly', '');
  zone.style.position = 'fixed';
  zone.style.opacity = '0';
  document.body.append(zone);
  zone.select();
  document.execCommand('copy');
  zone.remove();
}

export function createPiedDePage(): PiedDePageUi {
  const footer = document.createElement('footer');
  footer.className = 'app-footer';
  footer.hidden = true;

  const version = document.createElement('span');

  const mesure = document.createElement('details');
  mesure.className = 'pied-mesure';
  mesure.hidden = true;
  const resume = document.createElement('summary');
  const etapes = document.createElement('dl');
  etapes.className = 'pied-etapes';
  const copie = document.createElement('button');
  copie.type = 'button';
  copie.className = 'pied-copie';
  copie.textContent = TEXTES.pied.copierTrace;
  mesure.append(resume, etapes, copie);

  let traceAffichee = '';
  copie.addEventListener('click', () => {
    copier(traceAffichee);
    copie.textContent = TEXTES.pied.traceCopiee;
    setTimeout(() => {
      copie.textContent = TEXTES.pied.copierTrace;
    }, 1500);
  });

  footer.append(version, mesure);

  return {
    element: footer,

    afficherVersion(numero: string) {
      version.textContent = TEXTES.pied.version(numero);
      footer.hidden = false;
    },

    afficherMesure(trace: TraceDeMesure) {
      traceAffichee = JSON.stringify(trace, null, 2);
      resume.textContent = TEXTES.pied.analyse(duree(trace.totalMs));
      etapes.replaceChildren(...trace.etapes.flatMap(({ nom, ms }) => {
        const terme = document.createElement('dt');
        terme.textContent = TEXTES.pied.etapes[nom] ?? nom;
        const valeur = document.createElement('dd');
        valeur.textContent = duree(ms);
        return [terme, valeur];
      }));
      mesure.hidden = false;
    },
  };
}
