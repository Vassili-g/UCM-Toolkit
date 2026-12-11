/**
 * Le client d'un Worker de l'interface, commun aux plugins : le sandbox confie un travail à l'écran, le client le passe au Worker et rend
 * le résultat, ou la raison pour laquelle il n'y en a pas, après quoi le sandbox travaille lui-même. Le client ne connaît ni les messages
 * ni la règle de remplacement du plugin : le plugin les fournit par un `ProtocoleDeTravailleur`.
 *
 * Le Worker naît d'une source que le build embarque dans le bundle de l'écran (`build/travailleur-ui.cjs`), lancée depuis un `Blob` :
 * le plugin est un seul fichier HTML, sans second fichier à servir. Il naît au montage de l'écran (`demarrer`), une seule fois, pour que
 * son démarrage ne pèse pas sur la première requête ; une requête qui arrive avant `demarre` attend ce démarrage. S'il ne naît pas
 * (source absente, politique de contenu qui refuse le `Blob`), ne répond pas au démarrage, ou plante, le client le jette et replie les
 * requêtes avec la cause `indisponible`, `demarrage` ou `echec` ; il ne le relance pas dans la même session. Un Worker jeté perd l'état
 * qu'il gardait : le sandbox calcule alors lui-même.
 *
 * Plusieurs requêtes attendent ensemble, une par numéro de demande. La réponse d'une requête remplacée, et toute réponse que le
 * protocole dit ne pas correspondre à sa requête, sont ignorées.
 */

/** Le Worker répond `demarre` dès que son script est évalué. */
export interface ReponseDeDemarrage {
  readonly type: 'demarre';
}

/** Ce que le client emploie d'un Worker : l'objet du navigateur, ou un faux dans un test. */
export interface Travailleur<Requete, Reponse extends { readonly type: string }> {
  postMessage(message: Requete): void;
  terminate(): void;
  onmessage: ((evenement: { readonly data: Reponse | ReponseDeDemarrage }) => void) | null;
  onerror: ((evenement: unknown) => void) | null;
  onmessageerror: ((evenement: unknown) => void) | null;
}

/** Pourquoi une requête n'a pas de réponse du Worker. */
export type CauseDeRepli = 'indisponible' | 'demarrage' | 'echec';

/** Le temps, en millisecondes, que le Worker a pour dire `demarre`. */
export const DELAI_DE_DEMARRAGE = 5000;

/** Une requête dont la réponse est attendue. */
export interface Attendue<Suivi> {
  readonly suivi: Suivi;
  /** L'heure de réception de la requête, par `maintenant`. */
  readonly recuA: number;
  /** Vrai pour la première requête servie : elle a payé l'attente du démarrage. */
  readonly demarrage: boolean;
}

/** Ce que le plugin décide : ses messages, ses réponses et ce qu'une requête en remplace une autre. */
export interface ProtocoleDeTravailleur<Message, Requete, Reponse extends { readonly type: string; readonly demande: number }, Suivi extends { readonly demande: number }> {
  /** Ce que le client retient d'une requête jusqu'à sa réponse : son numéro de demande et son identité. */
  suivre(message: Message): Suivi;
  /** Le message que le Worker reçoit. */
  requete(message: Message): Requete;
  /** Vrai quand la requête `nouvelle` rend `ancienne` inutile : la réponse de `ancienne` sera ignorée. Absent, aucune requête n'en remplace une autre. */
  remplace?(nouvelle: Suivi, ancienne: Suivi): boolean;
  /** Vrai quand la réponse est celle de la requête attendue ; sinon elle est ignorée. Le client a déjà rapproché les numéros de demande. */
  correspond(reponse: Reponse, suivi: Suivi): boolean;
  /** Vrai pour une réponse qui annonce l'avancement sans achever la requête : elle reste attendue. */
  intermediaire?(reponse: Reponse): boolean;
  /** Reçoit une réponse qui correspond ; pour une réponse qui n'est pas intermédiaire, la requête n'est déjà plus attendue. */
  repondre(reponse: Reponse, attendue: Attendue<Suivi>): void;
  /** Reçoit une requête que le Worker ne servira pas. */
  replier(suivi: Suivi, cause: CauseDeRepli): void;
}

export interface OptionsDuClientDeTravailleur<Message, Requete, Reponse extends { readonly type: string; readonly demande: number }, Suivi extends { readonly demande: number }> {
  readonly protocole: ProtocoleDeTravailleur<Message, Requete, Reponse, Suivi>;
  /** Crée le Worker ; lève ou rend `null` quand il est impossible. */
  readonly fabriquer: () => Travailleur<Requete, Reponse> | null;
  readonly maintenant?: () => number;
  readonly delaiDeDemarrage?: number;
  /** Rend la fonction qui annule le rappel. `setTimeout` par défaut. */
  readonly planifier?: (rappel: () => void, ms: number) => () => void;
}

export interface ClientDeTravailleur<Message> {
  /** Crée le Worker et arme le délai de démarrage ; sans effet s'il existe déjà ou s'il a été jeté. L'écran l'appelle au montage. */
  demarrer(): void;
  /** Reçoit le travail du sandbox. */
  recevoir(message: Message): void;
  /** Vrai tant que le Worker peut servir : il n'a pas été jeté. */
  disponible(): boolean;
}

/**
 * Le Worker de `source`, lancé depuis un `Blob`, ou `null` quand le bundle n'en porte pas (Node, tests, galerie sans build).
 * L'adresse reste valide jusqu'à la fermeture de l'iframe, qui la crée une seule fois et ne paie qu'un `Blob`.
 */
export function travailleurDepuisSource<Requete, Reponse extends { readonly type: string }>(source: string | undefined): Travailleur<Requete, Reponse> | null {
  if (typeof source !== 'string' || source === '') return null;
  return new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))) as unknown as Travailleur<Requete, Reponse>;
}

export function creerClientDeTravailleur<Message, Requete, Reponse extends { readonly type: string; readonly demande: number }, Suivi extends { readonly demande: number }>(
  options: OptionsDuClientDeTravailleur<Message, Requete, Reponse, Suivi>,
): ClientDeTravailleur<Message> {
  const { protocole, fabriquer } = options;
  const maintenant = options.maintenant ?? Date.now;
  const delaiDeDemarrage = options.delaiDeDemarrage ?? DELAI_DE_DEMARRAGE;
  const planifier = options.planifier ?? ((rappel, ms) => {
    const minuterie = setTimeout(rappel, ms);
    return () => clearTimeout(minuterie);
  });

  let travailleur: Travailleur<Requete, Reponse> | null = null;
  let jete = false;
  let demarre = false;
  /** Vrai tant qu'aucune requête n'a été servie : la première mesure l'attente du démarrage. */
  let premiere = true;
  /** La cause d'un Worker jeté avant toute requête : la première requête la reçoit, comme si le Worker était né avec elle. */
  let causeEnAttente: CauseDeRepli | null = null;
  let arreterLeDelai: () => void = () => {};
  /** Les requêtes dont la réponse est attendue, par numéro de demande. */
  const attendues = new Map<number, Attendue<Suivi>>();

  function jeter(cause: CauseDeRepli): void {
    jete = true;
    arreterLeDelai();
    arreterLeDelai = () => {};
    const aRepondre = [...attendues.values()];
    if (aRepondre.length === 0 && premiere) causeEnAttente = cause;
    attendues.clear();
    const courant = travailleur;
    travailleur = null;
    try { courant?.terminate(); } catch { /* un Worker déjà mort n'a rien à fermer */ }
    for (const attendue of aRepondre) protocole.replier(attendue.suivi, cause);
  }

  function creer(): Travailleur<Requete, Reponse> | null {
    let neuf: Travailleur<Requete, Reponse> | null;
    try { neuf = fabriquer(); } catch { neuf = null; }
    if (!neuf) return null;
    neuf.onmessage = ({ data }) => {
      if (travailleur !== neuf || !data) return;
      if (data.type === 'demarre') {
        demarre = true;
        arreterLeDelai();
        arreterLeDelai = () => {};
        return;
      }
      const reponse = data as Reponse;
      const attendue = attendues.get(reponse.demande);
      if (!attendue || !protocole.correspond(reponse, attendue.suivi)) return;
      if (!protocole.intermediaire?.(reponse)) attendues.delete(reponse.demande);
      protocole.repondre(reponse, attendue);
    };
    // Un script qui ne charge pas, une exception hors du calcul ou un message illisible : le Worker n'est plus fiable.
    neuf.onerror = () => { if (travailleur === neuf) jeter(demarre ? 'echec' : 'demarrage'); };
    neuf.onmessageerror = () => { if (travailleur === neuf) jeter('echec'); };
    travailleur = neuf;
    return neuf;
  }

  function demarrer(): boolean {
    if (jete) return false;
    if (travailleur) return true;
    if (!creer()) {
      jete = true;
      return false;
    }
    arreterLeDelai = planifier(() => { if (!demarre) jeter('demarrage'); }, delaiDeDemarrage);
    return true;
  }

  return {
    demarrer() { demarrer(); },
    recevoir(message) {
      const recuA = maintenant();
      const suivi = protocole.suivre(message);
      if (!jete) demarrer();
      if (jete) {
        const cause = causeEnAttente ?? 'indisponible';
        causeEnAttente = null;
        premiere = false;
        protocole.replier(suivi, cause);
        return;
      }
      const actif = travailleur!;
      if (protocole.remplace) for (const [demande, ancienne] of [...attendues]) if (protocole.remplace(suivi, ancienne.suivi)) attendues.delete(demande);
      attendues.set(suivi.demande, { suivi, recuA, demarrage: premiere });
      premiere = false;
      try {
        actif.postMessage(protocole.requete(message));
      } catch {
        jeter('echec');
      }
    },
    disponible: () => !jete,
  };
}
