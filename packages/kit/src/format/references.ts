/**
 * La forme des références de tokens, leur relevé et leur résolution dans une
 * valeur JSON. Le lecteur fourni par l'appelant porte le contexte des tokens.
 *
 * Elle vit dans le format et non chez les lecteurs, parce que les deux côtés en
 * ont besoin et que seul le format voyage partout : le moteur la produit dans
 * le bundle du plugin Figma, le validateur la refuse dans Node, et le repo
 * consommateur la déballe dans un navigateur. Une définition qui ne serait
 * atteignable que par les lecteurs obligerait les deux autres à la recopier :
 * ce qu'ils faisaient.
 */

/** Le nom d'un segment ou d'un chemin : ni accolade ni espace. Source commune de toutes les formes ci-dessous. */
const SANS_ACCOLADE_NI_ESPACE = String.raw`[^{}\s]+`;

/**
 * Référence complète : la chaîne entière est entre accolades et porte au moins
 * un point séparateur, sans espace ni accolade interne.
 *
 * C'est cet ancrage qui distingue `{components.button.sizes.medium.gap}` d'une
 * phrase écrite par un designer dans `intent`, d'une note comme `{à définir}`,
 * ou d'un texte de maquette qui cite une référence sans en être une.
 */
export const TOKEN_REFERENCE = new RegExp(String.raw`^\{${SANS_ACCOLADE_NI_ESPACE}\.${SANS_ACCOLADE_NI_ESPACE}\}$`);

/**
 * Référence à un token de premier niveau, sans point : `{marque}`. Un contrat
 * n'en cite pas (`isTokenReference` la refuse), mais un alias de `tokens.json`
 * peut viser un token placé à la racine.
 */
export const REFERENCE_DE_PREMIER_NIVEAU = /^\{[^{}\s.]+\}$/;

/**
 * Les références complètes d'un texte, une expression globale neuve à chaque
 * appel pour qu'aucun `lastIndex` ne se partage. Une accolade précédée de `$`
 * ouvre l'interpolation d'un gabarit de code (`${a.b}`), pas une référence.
 */
export function referencesDansUnTexte(): RegExp {
  return new RegExp(String.raw`(?<!\$)\{${SANS_ACCOLADE_NI_ESPACE}\.${SANS_ACCOLADE_NI_ESPACE}\}`, 'g');
}

/**
 * Vrai si cette valeur est une référence de token, et rien d'autre.
 */
export function isTokenReference(value: unknown): value is string {
  return typeof value === 'string' && TOKEN_REFERENCE.test(value);
}

/**
 * Le chemin que désigne une chaîne d'alias de `tokens.json`, ou `null` si elle
 * n'en désigne aucun : une référence complète, ou une référence de premier
 * niveau.
 *
 * @example cheminDeReference('{marque}') // → 'marque'
 * @example cheminDeReference('{a b.c}') // → null
 */
export function cheminDeReference(value: unknown): string | null {
  return typeof value === 'string' && (TOKEN_REFERENCE.test(value) || REFERENCE_DE_PREMIER_NIVEAU.test(value))
    ? value.slice(1, -1)
    : null;
}

/** Les références DTCG d'une valeur JSON, dans l'ordre des champs et sans doublon. */
export function referencesDtcgDansValeur(valeur: unknown): Set<string> {
  const references = new Set<string>();
  const pile = [valeur];
  const vus = new Set<object>();
  while (pile.length > 0) {
    const courante = pile.pop();
    if (cheminDeReference(courante) !== null) references.add(courante as string);
    else if (courante !== null && typeof courante === 'object' && !vus.has(courante)) {
      vus.add(courante);
      const enfants = Object.values(courante);
      for (let rang = enfants.length - 1; rang >= 0; rang -= 1) pile.push(enfants[rang]);
    }
  }
  return references;
}

export type ResolutionDeReferencesDtcg =
  | { resolue: true; valeur: unknown }
  | { resolue: false; absentes: string[]; cycles: string[][] };

/**
 * Résout une valeur JSON sans la modifier. `lire` fournit la valeur contextuelle
 * après application des extensions de valeur, ou `undefined` si le token manque.
 * Un échec ne rend aucune valeur partielle. Les cycles nomment les
 * chemins du premier token répété au dernier, puis répètent le premier.
 */
export function resoudreReferencesDtcg(
  valeur: unknown,
  lire: (chemin: string) => unknown,
): ResolutionDeReferencesDtcg {
  const absentes = new Set<string>();
  const cycles = new Map<string, string[]>();
  const resolues = new Map<string, unknown>();
  const actifs = new Map<string, number>();
  const chaine: string[] = [];
  const taches: (() => void)[] = [];
  let resultat: unknown;

  // Les tâches gardent les chaînes longues hors de la pile d'appels.
  const empiler = (courante: unknown, rendre: (resolue: unknown) => void): void => {
    taches.push(() => {
      const chemin = cheminDeReference(courante);
      if (chemin !== null) {
        const rang = actifs.get(chemin);
        if (rang !== undefined) {
          const cycle = [...chaine.slice(rang), chemin];
          cycles.set(JSON.stringify(cycle), cycle);
        } else if (resolues.has(chemin)) rendre(resolues.get(chemin));
        else {
          const lue = lire(chemin);
          if (lue === undefined) absentes.add(courante as string);
          else {
            actifs.set(chemin, chaine.length);
            chaine.push(chemin);
            let resolue: unknown;
            taches.push(() => {
              chaine.pop();
              actifs.delete(chemin);
              resolues.set(chemin, resolue);
              rendre(resolue);
            });
            empiler(lue, (finale) => { resolue = finale; });
          }
        }
      } else if (courante !== null && typeof courante === 'object') {
        const copie = Array.isArray(courante) ? [...courante] : { ...courante };
        rendre(copie);
        const champs = Object.entries(courante);
        for (let rang = champs.length - 1; rang >= 0; rang -= 1) {
          const [cle, enfant] = champs[rang];
          empiler(enfant, (finale) => { Reflect.set(copie, cle, finale); });
        }
      } else rendre(courante);
    });
  };
  empiler(valeur, (finale) => { resultat = finale; });
  while (taches.length > 0) taches.pop()!();
  return absentes.size > 0 || cycles.size > 0
    ? { resolue: false, absentes: [...absentes].sort(), cycles: [...cycles.keys()].sort().map((cle) => cycles.get(cle)!) }
    : { resolue: true, valeur: resultat };
}

/**
 * Enrobe un nom de token en référence de contrat, entre accolades, même
 * convention que les références DTCG de `tokens.json`. Un token cité dans un
 * contrat est toujours un lien vers `tokens.json`, jamais une valeur : les
 * accolades le rendent explicite et le distinguent d'une chaîne littérale.
 * Le chemin lui-même vient de `normalizeName()`, les accolades sont un
 * enrobage, pas un renommage : les deux commandes restent recoupables.
 *
 * @example toRef('components.button.default.background')
 * // → '{components.button.default.background}'
 */
export function toRef(name: string): string {
  return `{${name}}`;
}

/**
 * Chemin nu d'une référence : l'inverse exact de `toRef`. Une chaîne qui n'est
 * pas une référence est rendue telle quelle.
 *
 * Elle est ici et pas ailleurs pour la même raison que `isTokenReference` :
 * déballer les accolades là où la forme n'est pas définie finirait par lire
 * « border} » comme le dernier segment d'un token, et un garde-fou entier se
 * tairait sans un mot.
 *
 * @example refPath('{components.button.default.border}')
 * // → 'components.button.default.border'
 */
export function refPath(reference: string): string {
  return isTokenReference(reference) ? reference.slice(1, -1) : reference;
}
