/**
 * Ce que les exécuteurs des chaînes F2 et F3 rendent de la même façon : un écart rapporté, une ligne de cas, les tableaux par série et
 * par propriété, la liste des écarts par rattachement et le détail de chaque cas.
 */

export interface EcartRapporte {
  readonly cas: string;
  readonly propriete: string;
  readonly sorte: string;
  readonly detail: string;
  readonly nombre: number;
  readonly connu: readonly string[];
  readonly resume: string;
  readonly verdict: string;
  readonly commande: string;
}

export interface LigneDeCas {
  readonly cas: string;
  readonly serie: string;
  readonly propriete: string;
  readonly verdict: string;
  readonly question?: string;
  readonly hypothese?: string;
  readonly description: string;
  readonly verifiees: number;
  readonly echouees: number;
  readonly tient: boolean;
  readonly ecarts: readonly EcartRapporte[];
  readonly notes: readonly string[];
  readonly millisecondes: number;
}

/** Une exception devient un écart du cas ; elle n'arrête pas les cas suivants. */
export async function executerLeCas<Resultat>(
  executer: () => Promise<Resultat>,
  enException: (erreur: unknown) => EcartRapporte,
): Promise<{ debut: number; resultat?: Resultat; exception?: EcartRapporte }> {
  const debut = performance.now();
  try {
    return { debut, resultat: await executer() };
  } catch (erreur) {
    return { debut, exception: enException(erreur) };
  }
}

/** Le message d'une exception de cas, suivi de trois lignes de sa pile. */
export const detailDeLException = (erreur: unknown): string =>
  erreur instanceof Error ? `${erreur.message}\n${(erreur.stack ?? '').split('\n').slice(1, 4).join('\n')}` : String(erreur);

const colonne = (texte: string, largeur: number): string => texte.padEnd(largeur);

function tableauParCle(lignes: readonly LigneDeCas[], cle: (ligne: LigneDeCas) => string): string[] {
  const groupes = new Map<string, LigneDeCas[]>();
  for (const ligne of lignes) groupes.set(cle(ligne), [...(groupes.get(cle(ligne)) ?? []), ligne]);
  const sortie = [`${colonne('', 6)}${colonne('cas', 6)}${colonne('tiennent', 10)}${colonne('écarts', 8)}${colonne('en attente', 11)}${colonne('vérifiées', 10)}${colonne('échouées', 9)}`];
  for (const [nom, groupe] of [...groupes].sort(([a], [b]) => a.localeCompare(b))) {
    const attendus = groupe.filter((ligne) => ligne.verdict === 'attendu');
    sortie.push(
      colonne(nom, 6) + colonne(String(groupe.length), 6) + colonne(String(groupe.filter((ligne) => ligne.tient).length), 10)
      + colonne(String(attendus.filter((ligne) => !ligne.tient).length), 8) + colonne(String(groupe.filter((ligne) => ligne.verdict === 'mesure' && !ligne.tient).length), 11)
      + colonne(String(groupe.reduce((somme, ligne) => somme + ligne.verifiees, 0)), 10) + colonne(String(groupe.reduce((somme, ligne) => somme + ligne.echouees, 0)), 9),
    );
  }
  return sortie;
}

/** Le rapport de la chaîne après sa ligne de titre : les totaux, les tableaux, les rattachements puis chaque cas. */
export function corpsDuRapport(lignes: readonly LigneDeCas[]): string[] {
  const sortie: string[] = [];
  sortie.push(`Cas qui tiennent : ${lignes.filter((ligne) => ligne.tient).length}. Écarts sur un cas attendu : ${lignes.filter((ligne) => ligne.verdict === 'attendu' && !ligne.tient).length}. Écarts sur un cas à mesurer : ${lignes.filter((ligne) => ligne.verdict === 'mesure' && !ligne.tient).length}.`);
  sortie.push('', 'Par série', ...tableauParCle(lignes, (ligne) => ligne.serie));
  sortie.push('', 'Par propriété', ...tableauParCle(lignes, (ligne) => ligne.propriete));
  const tous = lignes.flatMap((ligne) => ligne.ecarts);
  const parConnu = new Map<string, { cas: Set<string>; resume: string }>();
  for (const ecart of tous) {
    const cle = ecart.connu.join('+');
    const entree = parConnu.get(cle) ?? { cas: new Set<string>(), resume: ecart.resume };
    entree.cas.add(ecart.cas);
    parConnu.set(cle, entree);
  }
  sortie.push('', 'Écarts par rattachement');
  for (const [cle, { cas, resume }] of [...parConnu].sort(([a], [b]) => a.localeCompare(b))) sortie.push(`${cle} : ${cas.size} cas (${resume}) : ${[...cas].join(' ')}`);
  sortie.push('', 'Cas');
  for (const ligne of lignes) {
    const etat = ligne.tient ? 'tient' : ligne.verdict === 'mesure' ? 'ECART (mesure)' : 'ECART';
    sortie.push(`${ligne.cas} [${ligne.propriete}] ${etat} (${ligne.verifiees} vérifiées, ${ligne.echouees} échouées, ${ligne.millisecondes} ms${ligne.question ? `, ${ligne.question}` : ''}${ligne.hypothese ? `, ${ligne.hypothese}` : ''}) ${ligne.description}`);
    for (const note of ligne.notes) sortie.push(`    note : ${note}`);
    for (const ecart of ligne.ecarts) sortie.push(`    ${ecart.propriete} ${ecart.sorte} [${ecart.connu.join(' ')}] ${ecart.detail.replace(/\s*\n\s*/g, ' / ')}`);
  }
  return sortie;
}
