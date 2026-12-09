/** Relève les sous-arbres du prototype de compacité et compare leurs familles de chemins à la liste admise. */
import { createHash } from 'node:crypto';

type Chemin = (string | number)[];
export interface ContratDuCorpus { nom: string; contrat: any }
export interface FamilleAdmise {
  famille: string;
  raison: string;
  pertes?: { contrat: string; empreinte: string; occurrences: number }[];
}
export interface Releve {
  famille: string;
  empreinte: string;
  occurrences: number;
  octets: number;
  chemins: Chemin[];
  gainTable: number;
}
export interface Candidat extends Releve { contrat: string; raison?: string }

const CLES_MASQUEES = new Set([
  'pieces', 'props', 'tokens', 'strokes', 'values', 'viewStructures', 'variantViews', 'viewTypographies',
  'viewComposes', 'viewPaintPlacements', 'viewIcons', 'viewEffects', 'textStyles', 'effectStyles',
  'samples', 'propertyBindingDefinitions', 'axes', 'keyRoles',
]);
const octetsDe = (valeur: unknown): number => Buffer.byteLength(JSON.stringify(valeur));

/** Masque le propriétaire d'une pièce, les indices et les clés des catalogues, comme le prototype. */
export function familleDuChemin(chemin: Chemin): string {
  const relatif = chemin[0] === 'pieces' ? chemin.slice(2) : chemin;
  return relatif.map((segment, rang) => typeof segment === 'number' ? '[]'
    : rang > 0 && CLES_MASQUEES.has(String(relatif[rang - 1])) ? '*' : segment).join('/');
}

/** Les blocs uniques restent dans le relevé pour comparer les comptes des pertes avant une mutation. */
export function releverRedondance(contrat: unknown): Releve[] {
  const groupes = new Map<string, Releve>();
  const ajouter = (valeur: unknown, chemin: Chemin, famille: string) => {
    const serialise = JSON.stringify(valeur);
    const empreinte = createHash('sha256').update(serialise).digest('hex');
    const cle = `${famille}|${empreinte}`;
    const taille = Buffer.byteLength(serialise);
    const releve = groupes.get(cle) ?? { famille, empreinte, occurrences: 0, octets: taille, chemins: [], gainTable: 0 };
    releve.occurrences++;
    releve.chemins.push(chemin);
    // Estimation isolée : une entrée de table et un renvoi {$c:0} par occurrence, hors adresses des pertes.
    releve.gainTable = releve.occurrences * taille - octetsDe({ $table: [valeur] }) - releve.occurrences * octetsDe({ $c: 0 });
    groupes.set(cle, releve);
  };
  const parcourir = (valeur: any, chemin: Chemin) => {
    if (!valeur || typeof valeur !== 'object') return;
    if (octetsDe(valeur) > 64) ajouter(valeur, chemin, familleDuChemin(chemin));
    if (chemin.length === 3 && chemin[0] === 'meta' && chemin[1] === 'diagnostics' && valeur.code) {
      const { contractPath: _adresse, ...perte } = valeur;
      if (typeof perte.message === 'string') perte.message = perte.message.replace(/ Dans \d+ variantes\.$/, '');
      ajouter(perte, chemin, 'perte');
    }
    for (const [cle, enfant] of Object.entries(valeur)) {
      parcourir(enfant, [...chemin, Array.isArray(valeur) ? Number(cle) : cle]);
    }
  };
  parcourir(contrat, []);
  return [...groupes.values()];
}

/** Refuse les conteneurs et les jokers qui pourraient admettre une branche entière du contrat. */
export function chargerReference(contenu: string): FamilleAdmise[] {
  const reference: FamilleAdmise[] = JSON.parse(contenu);
  if (!Array.isArray(reference)) throw new Error('La référence doit être une liste de familles.');
  const familles = new Set<string>();
  for (const entree of reference) {
    const famille = entree?.famille;
    const segments = typeof famille === 'string' ? famille.split('/') : [];
    if (!famille || segments.some((segment) => !segment || segment === '**')
      || ['*', '[]'].includes(segments.at(-1)!) && segments.length < 3
      || segments.length === 1 && !['rendering', 'figmaVariantLabels'].includes(famille)
      || !entree.raison?.trim() || Object.keys(entree).some((cle) => !['famille', 'raison', 'pertes'].includes(cle))
      || entree.pertes !== undefined && (famille !== 'meta/diagnostics/[]' || !Array.isArray(entree.pertes)
        || entree.pertes.some((perte) => !perte.contrat || !/^[a-f0-9]{64}$/.test(perte.empreinte)
          || !Number.isInteger(perte.occurrences) || perte.occurrences < 2))
      || familles.has(famille)) {
      throw new Error(`Famille refusée dans la référence : ${JSON.stringify(famille)}.`);
    }
    familles.add(famille);
  }
  return reference;
}

const cleDePerte = (nom: string, empreinte: string): string => JSON.stringify([nom, empreinte]);

/** Seules les pertes déjà répétées ont un compte admis, les pertes uniques n'ont rien à autoriser. */
export function releverPertesAdmises(corpus: ContratDuCorpus[]): NonNullable<FamilleAdmise['pertes']> {
  return corpus.flatMap(({ nom, contrat }) => releverRedondance(contrat)
    .filter((releve) => releve.famille === 'perte' && releve.occurrences >= 2)
    .map(({ empreinte, occurrences }) => ({ contrat: nom, empreinte, occurrences })));
}

function perteRegroupableOuDupliquee(contrat: any, releve: Releve): boolean {
  const proprietaires = new Set<string>();
  for (const chemin of releve.chemins) {
    const perte = contrat.meta.diagnostics[chemin[2]];
    // Le §2.11 exclut les renvois et les catalogues du regroupement par variantes.
    const adresse = perte.contractPath ?? '';
    const maitre = /^(?:pieces\.[^.]+\.)?variants\[\d+\]$/.test(adresse);
    const proprietaire = maitre ? adresse.replace(/\[\d+\]$/, '') : adresse;
    if (proprietaires.has(proprietaire)) return true;
    proprietaires.add(proprietaire);
  }
  return false;
}

/** Rend des candidats et des références inutiles ; aucun candidat ne lève d'erreur. */
export function detecterRedondance(corpus: ContratDuCorpus[], reference: FamilleAdmise[]): {
  candidats: Candidat[]; inutiles: FamilleAdmise[];
} {
  const admises = new Set(reference.map((entree) => entree.famille));
  const pertesAvant = new Map(reference.flatMap((entree) => (entree.pertes ?? [])
    .map((perte) => [cleDePerte(perte.contrat, perte.empreinte), perte.occurrences] as const)));
  const vues = new Set<string>();
  const candidats: Candidat[] = [];
  for (const { nom, contrat } of corpus) {
    for (const releve of releverRedondance(contrat)) {
      const entree = { contrat: nom, ...releve };
      if (releve.occurrences < 2) continue;
      vues.add(releve.famille === 'perte' ? 'meta/diagnostics/[]' : releve.famille);
      const avant = pertesAvant.get(cleDePerte(nom, releve.empreinte)) ?? 0;
      if (releve.famille === 'perte'
        ? perteRegroupableOuDupliquee(contrat, releve) || releve.occurrences > avant
        : !admises.has(releve.famille)) {
        candidats.push(entree);
      }
    }
  }
  return { candidats, inutiles: reference.filter((entree) => !vues.has(entree.famille)) };
}
