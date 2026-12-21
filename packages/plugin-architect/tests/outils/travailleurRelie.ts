/** Le Worker de l'écran relié à `servirLesCalculs` sans navigateur, et la chaîne sandbox, écran et Worker des tests de contrôles distants. */
import type { MessageDeCalculDesNoms, ReponseDuCalculDesNoms } from '../../src/messages/calculDesNoms';
import { creerPortDistant } from '../../src/nomenclature/distant';
import { creerCalculateurDeNoms, type TravailleurDeNoms } from '../../src/ui/nomenclature/calculDesNoms';
import { servirLesCalculs, type ReponseDuTravailleur, type RequeteDuTravailleur } from '../../src/ui/nomenclature/calculDesNomsWorker';

/** La copie JSON qu'un message subit à chaque pont entre le sandbox, l'écran et le Worker. */
export const parLePont = <T>(valeur: T): T => JSON.parse(JSON.stringify(valeur)) as T;

/**
 * Un Worker relié à `servirLesCalculs` sans navigateur : chaque message traverse une copie JSON dans les deux sens. `copierLesReponses: false`
 * rend les réponses en place, dans l'ordre où le Worker les envoie.
 */
export function travailleurRelie(options: { readonly copierLesReponses?: boolean } = {}): TravailleurDeNoms {
  const portee = {
    postMessage: (message: ReponseDuTravailleur) => { travailleur.onmessage?.({ data: options.copierLesReponses === false ? message : parLePont(message) }); },
    onmessage: null as null | ((evenement: { data: RequeteDuTravailleur }) => void),
  };
  let demarre = false;
  const travailleur: TravailleurDeNoms = {
    postMessage(message) {
      if (!demarre) {
        demarre = true;
        servirLesCalculs(portee);
      }
      portee.onmessage?.({ data: parLePont(message) });
    },
    terminate() {},
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  };
  return travailleur;
}

/** Le sandbox, l'écran et le Worker reliés comme dans le plugin : le port envoie à l'écran, qui répond au port ; `envoyes` garde ce que le sandbox envoie. */
export function chaineDuWorker() {
  const envoyes: MessageDeCalculDesNoms[] = [];
  const port = creerPortDistant({
    revision: () => 'r',
    envoyer: (message) => { envoyes.push(message); calculateur.recevoir(parLePont(message)); },
    planifier: () => () => {},
  });
  const calculateur = creerCalculateurDeNoms({
    envoyer: (reponse: ReponseDuCalculDesNoms) => { port.recevoir(parLePont(reponse)); },
    fabriquer: travailleurRelie,
  });
  return { port, envoyes };
}
