/**
 * La file d'un Worker de calcul, côté Worker : elle sert une requête à la fois, sans interrompre celle qui a commencé, et remet chaque
 * service à plus tard (`differer`) pour que les requêtes arrivées entre-temps la rejoignent. Le Worker des noms d'Architect et celui des
 * tokens de l'Exporter l'emploient ; chacun dit quels messages il sert, laquelle passe en premier et ce qu'il répond.
 */

export interface OptionsDeLaFileDuTravailleur<Requete> {
  /** Vrai pour un message que la file sert ; les autres sont ignorés. Le message vient d'ailleurs : il peut ne pas être une requête. */
  readonly accepte: (message: Requete | null | undefined) => boolean;
  /** Le rang, dans la file non vide, de la requête servie maintenant. */
  readonly choisir: (file: readonly Requete[]) => number;
  /** Vrai quand `nouvelle` rend `ancienne` inutile : `ancienne` quitte la file sans réponse. Absent, aucune ne remplace l'autre. */
  readonly remplace?: (nouvelle: Requete, ancienne: Requete) => boolean;
  /** Sert la requête et poste sa réponse ; `recuA` est l'heure d'arrivée du message. */
  readonly servir: (requete: Requete, recuA: number) => void;
  /** Absent, la requête est servie à l'arrivée du message : un test n'a pas de file à ordonner. */
  readonly differer?: (rappel: () => void) => void;
}

/** Branche la file sur la portée du Worker (`onmessage`). */
export function ouvrirLaFileDuTravailleur<Requete>(
  portee: { onmessage: ((evenement: { readonly data: Requete }) => void) | null },
  options: OptionsDeLaFileDuTravailleur<Requete>,
): void {
  const differer = options.differer ?? ((rappel) => rappel());
  const file: { readonly requete: Requete; readonly recuA: number }[] = [];
  let prevu = false;

  function servirLaSuivante(): void {
    prevu = false;
    if (file.length === 0) return;
    const [suivante] = file.splice(options.choisir(file.map(({ requete }) => requete)), 1);
    if (suivante) options.servir(suivante.requete, suivante.recuA);
    if (file.length > 0) prevoir();
  }

  function prevoir(): void {
    if (prevu) return;
    prevu = true;
    differer(servirLaSuivante);
  }

  portee.onmessage = ({ data }) => {
    if (!options.accepte(data)) return;
    const remplace = options.remplace;
    if (remplace) for (let i = file.length - 1; i >= 0; i--) if (remplace(data, file[i].requete)) file.splice(i, 1);
    file.push({ requete: data, recuA: Date.now() });
    prevoir();
  };
}
