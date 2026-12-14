/**
 * Les trois vues du tiroir de la destination : la liste des destinations (les dépôts enregistrés, puis « Télécharger sur ce
 * poste », « Ajouter un dépôt » et « Gérer les dépôts »), le formulaire d'ajout, et la gestion, une carte par dépôt dans l'ordre
 * d'ajout. Ce module ne sait ni ouvrir ni fermer le tiroir : le pied le fait, et ce module lui dit quelle vue montrer d'abord.
 *
 * Les cartes se rendent par identité : un message `settings` met à jour les cartes existantes sans refermer une carte dépliée
 * ni remplacer une saisie en cours. Le formulaire d'ajout est une carte à part, neuve à chaque ouverture : un jeton collé ne
 * survit pas à la fermeture du tiroir.
 */
import type { PluginMessage, ReglagesPublics } from '../../messages';
import { TERMES } from '../../forges/termes';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { creerOptionDeDestination } from 'ucm-plugin-socle/src/ui/Publication';
import { creerSvgDuSigne } from 'ucm-plugin-socle/src/ui/Signe';
import { createCarteDepot } from './CarteDepot';
import type { CarteDepotUi } from './CarteDepot';
import { TEXTES } from '../textes';
import { versSandbox } from '../pont';

type DepotEnregistre = Extract<PluginMessage, { type: 'depot-enregistre' }>;
type DepotTeste = Extract<PluginMessage, { type: 'depot-teste' }>;
type DepotsIllisibles = Extract<PluginMessage, { type: 'depots-illisibles' }>;

/** Les vues du tiroir. */
export type VueDuTiroir = 'destination' | 'ajout' | 'gestion';

export interface OptionsListeDesDepots {
  /** Le designer a choisi une destination : le tiroir se referme. */
  auChoisir: () => void;
  /** Les boutons « Ajouter un dépôt » et « Gérer les dépôts » de la liste. */
  auDemanderLaVue: (vue: Extract<VueDuTiroir, 'ajout' | 'gestion'>) => void;
  /** Le formulaire d'ajout a enregistré un dépôt, ou a été annulé (`id` nul). */
  auFermerLAjout: (id: string | null) => void;
}

export interface ListeDesDepotsUi {
  /** La liste des destinations, mise à jour à chaque `settings`. */
  destination: HTMLElement;
  /** Les cartes des dépôts enregistrés, ou le constat d'une liste illisible. */
  gestion: HTMLElement;
  /** Un formulaire d'ajout neuf. */
  nouvelAjout(): HTMLElement;
  /** La vue que le clic sur la destination montre : l'ajout sans dépôt, la gestion d'une liste illisible. */
  vueParDefaut(): VueDuTiroir;
  accepterReglages(reglages: ReglagesPublics): void;
  recevoirEnregistrement(message: DepotEnregistre): void;
  recevoirTest(message: DepotTeste): void;
  /** Remplace la liste par le constat et le geste, tant qu'elle ne se lit pas. */
  signalerIllisible(message: DepotsIllisibles): void;
  /** L'arrivée par la connexion en échec : le dépôt actif se déplie et vient dans la vue. */
  montrerLActifEnEchec(): void;
  liberer(): void;
}

export function createListeDesDepots({ auChoisir, auDemanderLaVue, auFermerLAjout }: OptionsListeDesDepots): ListeDesDepotsUi {
  const destination = document.createElement('div');
  destination.className = 'destinations-du-tiroir';

  const gestion = document.createElement('div');
  gestion.className = 'page-stack';

  const vide = document.createElement('p');
  vide.className = 'subtitle';
  vide.textContent = TEXTES.depots.vide;

  const liste = document.createElement('div');
  liste.className = 'page-stack';

  /*
   * Une liste illisible prend toute la place de la gestion : le sandbox n'envoie
   * plus de `settings`, donc aucune carte n'est à jour, et toute écriture
   * commence par une lecture qui lève. Ajouter un dépôt échouerait.
   */
  let illisible = false;
  const panneauIllisible = document.createElement('div');
  panneauIllisible.className = 'page-stack';
  panneauIllisible.hidden = true;
  const constatIllisible = document.createElement('p');
  constatIllisible.className = 'depot-repli';
  const gesteIllisible = document.createElement('p');
  gesteIllisible.className = 'subtitle';
  const reinitialiser = createButton({
    label: TEXTES.depots.reinitialiser,
    variant: 'secondary',
    onClick: () => versSandbox({ type: 'reinitialiser-depots' }),
  });
  panneauIllisible.append(constatIllisible, gesteIllisible, reinitialiser);

  /** Les cartes des dépôts enregistrés, par identité. */
  const cartes = new Map<string, CarteDepotUi>();
  /**
   * Les cartes qui attendent le test de leur enregistrement pour se replier, et
   * la génération de ce test : `null` tant qu'il n'a pas commencé.
   *
   * Un test annonce sa génération en `checking` avant de rendre son résultat,
   * et une génération périmée ne rend rien. Sans ce numéro, une carte dont le
   * test a été périmé attendait sans fin, et le test suivant de son dépôt, venu
   * d'un rafraîchissement, la repliait comme s'il suivait un enregistrement.
   */
  const enAttenteDeTest = new Map<CarteDepotUi, number | null>();
  /** La génération du dernier test affiché, par dépôt. */
  const generations = new Map<string, number>();
  let actif: string | null = null;
  let requetes = 0;
  let formulaires = 0;
  let aucunDepot = true;
  /** Le formulaire d'ajout ouvert : seul celui-là reçoit une réponse d'enregistrement. */
  let ajout: { cle: string; carte: CarteDepotUi } | null = null;

  function creer(cle: string): CarteDepotUi {
    const carte = createCarteDepot({
      cle,
      onEnregistrer(emettrice, settings) {
        requetes += 1;
        versSandbox({ type: 'enregistrer-depot', requete: requetes, carte: cle, id: emettrice.id(), settings });
        return requetes;
      },
      onSupprimer(emettrice) {
        const id = emettrice.id();
        if (id) versSandbox({ type: 'supprimer-depot', id });
      },
      onSeConnecter: (id) => versSandbox({ type: 'activer-depot', id }),
    });
    cartes.set(cle, carte);
    return carte;
  }

  const ajouter = createButton({
    label: TEXTES.destination.ajouter,
    variant: 'secondary',
    onClick: () => auDemanderLaVue('ajout'),
  });
  ajouter.prepend(creerSvgDuSigne('ajouter', 14));

  function rafraichirLaGestion() {
    panneauIllisible.hidden = !illisible;
    liste.hidden = illisible;
    ajouter.hidden = illisible;
    vide.hidden = illisible || cartes.size > 0;
  }
  gestion.append(panneauIllisible, vide, liste, ajouter);
  rafraichirLaGestion();

  /** Un bouton d'action du tiroir, sans contour, avec son signe. */
  function actionDuTiroir(libelle: string, signe: string, vue: Extract<VueDuTiroir, 'ajout' | 'gestion'>): HTMLButtonElement {
    const bouton = createButton({ label: libelle, variant: 'texte', onClick: () => auDemanderLaVue(vue) });
    bouton.classList.add('action-du-tiroir');
    bouton.prepend(creerSvgDuSigne(signe, 16));
    return bouton;
  }

  /** La liste des destinations : un dépôt par option, le poste, puis les deux actions. */
  function rendreLaDestination(reglages: ReglagesPublics) {
    // Sans dépôt actif, ou en export local, l'export est téléchargé : l'option du poste est celle qui est choisie.
    const surLePoste = reglages.exportLocal || reglages.actif === null;
    const optionsDesDepots = reglages.depots.map((depot) => creerOptionDeDestination({
      signe: 'depot',
      nom: depot.nom,
      detail: TEXTES.destination.ligneDuDepot(depot.baseBranch, TERMES[depot.forge].forge),
      active: !surLePoste && depot.id === reglages.actif,
      auClic: () => {
        if (surLePoste || depot.id !== reglages.actif) versSandbox({ type: 'activer-depot', id: depot.id });
        auChoisir();
      },
    }));
    const optionDuPoste = creerOptionDeDestination({
      signe: 'telecharger',
      nom: TEXTES.destination.telechargerSurCePoste,
      detail: TEXTES.destination.detailDuPoste,
      active: surLePoste,
      auClic: () => {
        if (!surLePoste) versSandbox({ type: 'export-local', valeur: true });
        auChoisir();
      },
    });
    const actions = document.createElement('div');
    actions.className = 'actions-du-tiroir';
    actions.append(actionDuTiroir(TEXTES.destination.ajouter, 'ajouter', 'ajout'), actionDuTiroir(TEXTES.destination.gerer, 'depot', 'gestion'));
    // Un filet sépare les dépôts, le poste et les deux actions (maquette S7).
    const filet = () => {
      const trait = document.createElement('hr');
      trait.className = 'filet-du-tiroir';
      return trait;
    };
    destination.replaceChildren(...optionsDesDepots, ...(optionsDesDepots.length > 0 ? [filet()] : []), optionDuPoste, filet(), actions);
  }

  return {
    destination,
    gestion,
    nouvelAjout() {
      formulaires += 1;
      const cle = `nouvelle-${formulaires}`;
      const carte = createCarteDepot({
        cle,
        formulaire: { auAnnuler: () => auFermerLAjout(null) },
        onEnregistrer(emettrice, settings) {
          requetes += 1;
          versSandbox({ type: 'enregistrer-depot', requete: requetes, carte: cle, id: null, settings });
          return requetes;
        },
        onSupprimer: () => {},
        onSeConnecter: () => {},
      });
      ajout = { cle, carte };
      return carte.element;
    },
    vueParDefaut: () => (illisible ? 'gestion' : aucunDepot ? 'ajout' : 'destination'),
    accepterReglages(reglages: ReglagesPublics) {
      // Un `settings` prouve que la liste se lit de nouveau.
      illisible = false;
      aucunDepot = reglages.depots.length === 0;
      // En export local, aucune carte n'est connectée : toutes proposent « Se connecter ».
      actif = reglages.exportLocal ? null : reglages.actif;
      const recus = new Set(reglages.depots.map(({ id }) => id));
      for (const [id, carte] of [...cartes]) {
        if (!recus.has(id)) {
          cartes.delete(id);
          enAttenteDeTest.delete(carte);
          carte.element.remove();
        }
      }
      const ordre: HTMLElement[] = [];
      for (const depot of reglages.depots) {
        let carte = cartes.get(depot.id);
        if (!carte) {
          carte = creer(depot.id);
          carte.deplier(false);
        }
        carte.poser(depot, depot.id === actif);
        ordre.push(carte.element);
      }
      liste.replaceChildren(...ordre);
      rafraichirLaGestion();
      rendreLaDestination(reglages);
    },
    recevoirEnregistrement({ requete, carte: cle, id, erreurs }: DepotEnregistre) {
      if (ajout?.cle === cle) {
        // Le formulaire d'ajout garde ses erreurs ; accepté, le tiroir passe à la suite.
        if (ajout.carte.recevoirEnregistrement(requete, id, erreurs)) auFermerLAjout(id);
        return;
      }
      const carte = cartes.get(cle);
      if (carte?.recevoirEnregistrement(requete, id, erreurs)) enAttenteDeTest.set(carte, null);
    },
    recevoirTest(message: DepotTeste) {
      const carte = cartes.get(message.id);
      if (!carte || (generations.get(message.id) ?? 0) > message.generation) return;
      generations.set(message.id, message.generation);
      carte.afficherTest(message, message.destination);
      if (!enAttenteDeTest.has(carte)) return;
      if (message.etat === 'checking') {
        // Le premier test annoncé après l'enregistrement est le sien.
        if (enAttenteDeTest.get(carte) === null) enAttenteDeTest.set(carte, message.generation);
        return;
      }
      const attendue = enAttenteDeTest.get(carte);
      enAttenteDeTest.delete(carte);
      // La carte se replie après un enregistrement accepté et un test réussi ;
      // elle reste dépliée tant que le test échoue, et sur le résultat d'un
      // test qui n'est pas celui de son enregistrement.
      if (attendue === message.generation && message.etat === 'connected') carte.deplier(false);
    },
    signalerIllisible({ texte, geste }: DepotsIllisibles) {
      illisible = true;
      constatIllisible.textContent = texte;
      gesteIllisible.textContent = geste;
      rafraichirLaGestion();
    },
    montrerLActifEnEchec() {
      const carte = actif ? cartes.get(actif) : null;
      if (!carte?.enEchec()) return;
      carte.deplier(true);
      carte.element.scrollIntoView?.({ block: 'nearest' });
    },
    liberer() {
      for (const carte of cartes.values()) carte.liberer();
      ajout?.carte.liberer();
    },
  };
}
