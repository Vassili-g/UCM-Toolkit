/**
 * L'empreinte du contrat publié et le sceau de sa validation, partagés par Architect et l'Exporter.
 * Le hachage ne dépend d'aucune API de chiffrement ni d'encodage du sandbox Figma.
 */
import type { Contract } from '../format/types.js';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '../referentiel/produits.js';
import { classerLaDonnee } from './donnee.js';

export const CLE_DU_SCEAU = CLES_D_ARCHITECT.sceauValidation;
export const VERSION_DU_SCEAU = 1;
export const VERSION_DE_L_EMPREINTE = 2;
export const VERSION_DU_MOTEUR_DE_VALIDATION = 1;

export interface SceauDeValidation {
  readonly version: number;
  readonly empreinteVersion: number;
  readonly moteurVersion: number;
  readonly date: string;
  readonly empreinte: string;
  readonly ignores: readonly string[];
}

export type SceauLu =
  | { readonly etat: 'absent' }
  | { readonly etat: 'illisible' }
  | { readonly etat: 'futur'; readonly version: number }
  | { readonly etat: 'courant'; readonly sceau: SceauDeValidation };

export type EntreeDuVerdictDuSceau = Pick<SceauDeValidation, 'empreinte' | 'ignores' | 'empreinteVersion' | 'moteurVersion'>;
export type VerdictDuSceau = 'valide' | 'absent' | 'illisible' | 'futur'
  | 'perime-empreinte' | 'perime-ignores' | 'perime-version';

/** Le texte canonique d'une valeur JSON : clés triées à toute profondeur, listes dans leur ordre. Partagé avec `empreinteDuComposant`. */
export function canoniser(valeur: unknown): string | undefined {
  if (Array.isArray(valeur)) return `[${Array.from(valeur, element => canoniser(element) ?? 'null').join(',')}]`;
  if (valeur === null || typeof valeur !== 'object') return JSON.stringify(valeur);
  const objet = valeur as Record<string, unknown>;
  const champs: string[] = [];
  for (const cle of Object.keys(objet).sort()) {
    const contenu = canoniser(objet[cle]);
    if (contenu !== undefined) champs.push(`${JSON.stringify(cle)}:${contenu}`);
  }
  return `{${champs.join(',')}}`;
}

/** Retire le seul champ racine `meta`, qui porte aussi tous les diagnostics du contrat. */
export function projectionCanoniqueDuContrat(contrat: Contract): string {
  const { meta, ...contenu } = contrat;
  return canoniser(contenu)!;
}

function octetsUtf8(texte: string): Uint8Array {
  const octets = new Uint8Array(texte.length * 3);
  let taille = 0;
  for (let position = 0; position < texte.length; position++) {
    let point = texte.codePointAt(position)!;
    if (point > 0xffff) position++;
    else if (point >= 0xd800 && point <= 0xdfff) point = 0xfffd;
    if (point < 0x80) octets[taille++] = point;
    else if (point < 0x800) {
      octets[taille++] = 0xc0 | (point >>> 6);
      octets[taille++] = 0x80 | (point & 0x3f);
    } else if (point < 0x10000) {
      octets[taille++] = 0xe0 | (point >>> 12);
      octets[taille++] = 0x80 | ((point >>> 6) & 0x3f);
      octets[taille++] = 0x80 | (point & 0x3f);
    } else {
      octets[taille++] = 0xf0 | (point >>> 18);
      octets[taille++] = 0x80 | ((point >>> 12) & 0x3f);
      octets[taille++] = 0x80 | ((point >>> 6) & 0x3f);
      octets[taille++] = 0x80 | (point & 0x3f);
    }
  }
  return octets.subarray(0, taille);
}

// Constantes des 64 tours de SHA-256.
const CONSTANTES_SHA256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotationDroite(mot: number, rang: number): number {
  return (mot >>> rang) | (mot << (32 - rang));
}

/** Rend le SHA-256 du texte UTF-8 en 64 caractères hexadécimaux minuscules. */
export function sha256(texte: string): string {
  const octets = octetsUtf8(texte);
  const message = new Uint8Array(Math.ceil((octets.length + 9) / 64) * 64);
  message.set(octets);
  message[octets.length] = 0x80;
  const vue = new DataView(message.buffer);
  const bits = octets.length * 8;
  vue.setUint32(message.length - 8, Math.floor(bits / 0x100000000));
  vue.setUint32(message.length - 4, bits >>> 0);
  const etat = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const mots = new Uint32Array(64);
  for (let debut = 0; debut < message.length; debut += 64) {
    for (let rang = 0; rang < 16; rang++) mots[rang] = vue.getUint32(debut + rang * 4);
    for (let rang = 16; rang < 64; rang++) {
      const gauche = mots[rang - 15];
      const droite = mots[rang - 2];
      const sigma0 = rotationDroite(gauche, 7) ^ rotationDroite(gauche, 18) ^ (gauche >>> 3);
      const sigma1 = rotationDroite(droite, 17) ^ rotationDroite(droite, 19) ^ (droite >>> 10);
      mots[rang] = mots[rang - 16] + sigma0 + mots[rang - 7] + sigma1;
    }
    let [a, b, c, d, e, f, g, h] = etat;
    for (let rang = 0; rang < 64; rang++) {
      const somme1 = rotationDroite(e, 6) ^ rotationDroite(e, 11) ^ rotationDroite(e, 25);
      const choix = (e & f) ^ (~e & g);
      const premier = (h + somme1 + choix + CONSTANTES_SHA256[rang] + mots[rang]) >>> 0;
      const somme0 = rotationDroite(a, 2) ^ rotationDroite(a, 13) ^ rotationDroite(a, 22);
      const majorite = (a & b) ^ (a & c) ^ (b & c);
      const second = (somme0 + majorite) >>> 0;
      h = g; g = f; f = e; e = (d + premier) >>> 0;
      d = c; c = b; b = a; a = (premier + second) >>> 0;
    }
    const suite = [a, b, c, d, e, f, g, h];
    for (let rang = 0; rang < 8; rang++) etat[rang] += suite[rang];
  }
  return Array.from(etat, mot => mot.toString(16).padStart(8, '0')).join('');
}

/** Hache le contrat sans les métadonnées d'export ; l'ordre des tableaux reste significatif. */
export function empreinteDuContrat(contrat: Contract): string {
  return sha256(projectionCanoniqueDuContrat(contrat));
}

const LIMITE_DU_SCEAU = 100_000;
const TAILLE_DE_L_ADRESSE = octetsUtf8(ESPACE_ARCHITECT + CLE_DU_SCEAU).length;

function depasseLaLimite(texte: string): boolean {
  return octetsUtf8(texte).length + TAILLE_DE_L_ADRESSE > LIMITE_DU_SCEAU;
}

function versionPositive(valeur: unknown): valeur is number {
  return typeof valeur === 'number' && Number.isSafeInteger(valeur) && valeur > 0;
}

function dateUtc(valeur: unknown): valeur is string {
  if (typeof valeur !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(valeur)) return false;
  const temps = Date.parse(valeur);
  if (!Number.isFinite(temps)) return false;
  const normalisee = valeur.replace(/(?:\.(\d{1,3}))?Z$/, (_, fraction: string | undefined) => `.${(fraction ?? '').padEnd(3, '0')}Z`);
  return new Date(temps).toISOString() === normalisee;
}

function estUnSceau(objet: Record<string, unknown>): objet is Record<string, unknown> & SceauDeValidation {
  return objet.version === VERSION_DU_SCEAU
    && versionPositive(objet.empreinteVersion) && versionPositive(objet.moteurVersion)
    && dateUtc(objet.date)
    && typeof objet.empreinte === 'string' && /^[a-f0-9]{64}$/.test(objet.empreinte)
    && Array.isArray(objet.ignores) && objet.ignores.every(id => typeof id === 'string');
}

/** Trie les identifiants sans modifier l'entrée ; refuse une forme invalide ou une entrée Figma de plus de 100 kB. */
export function ecrireLeSceau(sceau: SceauDeValidation): string {
  if (!estUnSceau({ ...sceau })) throw new Error('Sceau de validation illisible.');
  const texte = JSON.stringify({
    version: sceau.version, empreinteVersion: sceau.empreinteVersion, moteurVersion: sceau.moteurVersion,
    date: sceau.date, empreinte: sceau.empreinte, ignores: [...sceau.ignores].sort(),
  });
  if (depasseLaLimite(texte)) throw new Error('Le sceau de validation dépasse 100 kB.');
  return texte;
}

/** Classe sans migration ; une enveloppe future reste distincte d'un contenu illisible. */
export function lireLeSceau(texte: string): SceauLu {
  if (depasseLaLimite(texte)) return { etat: 'illisible' };
  const lu = classerLaDonnee(texte, { champ: 'version', courante: VERSION_DU_SCEAU, premiere: VERSION_DU_SCEAU });
  if (lu.etat === 'absente') return { etat: 'absent' };
  if (lu.etat === 'future') return { etat: 'futur', version: lu.version };
  if (lu.etat !== 'courante' || !estUnSceau(lu.valeur)) return { etat: 'illisible' };
  const sceau = lu.valeur;
  return { etat: 'courant', sceau: {
    version: sceau.version, empreinteVersion: sceau.empreinteVersion, moteurVersion: sceau.moteurVersion,
    date: sceau.date, empreinte: sceau.empreinte, ignores: [...sceau.ignores].sort(),
  } };
}

/** Compare les versions avant le contenu ; la date ne fait jamais expirer le sceau. */
export function verdictDuSceau(lu: SceauLu, actuel: EntreeDuVerdictDuSceau): VerdictDuSceau {
  if (lu.etat !== 'courant') return lu.etat;
  const sceau = lu.sceau;
  if (sceau.empreinteVersion !== actuel.empreinteVersion || sceau.moteurVersion !== actuel.moteurVersion) return 'perime-version';
  if (sceau.empreinte !== actuel.empreinte) return 'perime-empreinte';
  const ignores = [...actuel.ignores].sort();
  if (sceau.ignores.length !== ignores.length || [...sceau.ignores].sort().some((id, rang) => id !== ignores[rang])) return 'perime-ignores';
  return 'valide';
}
