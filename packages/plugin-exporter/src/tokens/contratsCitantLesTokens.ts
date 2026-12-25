/** Les références des contrats sur la branche de base, rangées par blob sans conserver les contrats. */
import { jsonSansBom } from '@ucm-kit/core/format';
import { cheminDeReference, collecterReferences, sansEchantillon } from '@ucm-kit/core/lecteurs/navigateur';
import { utf8ByteLength } from '../base64';
import type { Forge } from '../forges/forge';
import { cleDuDepot, PLAFOND_D_UN_APLATI } from './rangement';

export const MAXIMUM_DE_CONTRATS = 200;
/** Le cache des références garde au plus 1 Mo, tous dépôts confondus. */
export const PLAFOND_DES_REFERENCES = PLAFOND_D_UN_APLATI;
const CLE_DES_REFERENCES = 'tokens-references-contrats-v1';

export type ContratsCitantLesTokens =
  | { etat: 'lu'; parToken: Record<string, string[]> }
  | { etat: 'arretee'; cause: 'plafond' | 'forge' };

type Stockage = { getAsync(cle: string): Promise<unknown>; setAsync(cle: string, valeur: unknown): Promise<unknown> };
type Cache = Record<string, { blobs: Record<string, string[]>; ecritLe: number }>;
const objet = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

function lireLeCache(valeur: unknown): Cache {
  const cache: Cache = Object.create(null);
  if (!objet(valeur)) return cache;
  for (const [cle, entree] of Object.entries(valeur)) {
    if (!objet(entree) || !objet(entree.blobs) || typeof entree.ecritLe !== 'number' || !Number.isFinite(entree.ecritLe)) continue;
    const blobs: Record<string, string[]> = Object.create(null);
    for (const [empreinte, tokens] of Object.entries(entree.blobs)) {
      if (Array.isArray(tokens) && tokens.every((token) => typeof token === 'string')) blobs[empreinte] = tokens;
    }
    cache[cle] = { blobs, ecritLe: entree.ecritLe };
  }
  return cache;
}

/** Sans forge ou dossier, aucune recherche. Toute lecture refusée abandonne le résultat entier (M8). */
export async function rechercherLesContrats(
  forge: Forge | null, dossier: string, identite: string, stockage: Stockage,
): Promise<ContratsCitantLesTokens | undefined> {
  if (!forge || !dossier) return undefined;
  const cache = lireLeCache(await stockage.getAsync(CLE_DES_REFERENCES).catch(() => undefined));
  const cle = cleDuDepot(identite).cle;
  const anciens = cache[cle]?.blobs ?? Object.create(null) as Record<string, string[]>;
  const blobs: Record<string, string[]> = Object.create(null);
  async function ranger(): Promise<void> {
    // Une autre recherche a pu ranger l'entrée d'un autre dépôt pendant les lectures de la forge : relire avant d'écrire.
    const cache = lireLeCache(await stockage.getAsync(CLE_DES_REFERENCES).catch(() => undefined));
    cache[cle] = { blobs, ecritLe: Date.now() };
    const cles = Object.keys(cache).sort((a, b) => cache[a].ecritLe - cache[b].ecritLe);
    for (const ancienne of cles) {
      if (utf8ByteLength(JSON.stringify(cache)) <= PLAFOND_DES_REFERENCES) break;
      delete cache[ancienne];
    }
    await stockage.setAsync(CLE_DES_REFERENCES, cache).catch(() => undefined);
  }
  let listeLue = false;
  try {
    const liste = await forge.listerFichiers(dossier);
    if (liste.tronque) return { etat: 'arretee', cause: 'forge' };
    const prefixe = `${dossier.replace(/\/$/, '')}/`;
    const fichiers = liste.fichiers.filter(({ chemin }) => chemin.startsWith(prefixe) && chemin.endsWith('.contract.json'));
    listeLue = true;
    // Les blobs disparus quittent le cache même si le nombre de contrats arrête les lectures.
    for (const { empreinte } of fichiers) if (anciens[empreinte]) blobs[empreinte] = anciens[empreinte];
    if (fichiers.length > MAXIMUM_DE_CONTRATS) {
      await ranger();
      return { etat: 'arretee', cause: 'plafond' };
    }
    const parToken: Record<string, string[]> = Object.create(null);
    for (const { chemin, empreinte } of fichiers) {
      if (!blobs[empreinte]) {
        const fichier = await forge.lireFichier(chemin);
        if (!fichier) throw new Error('Contrat absent');
        const contrat: unknown = jsonSansBom(fichier.contenu);
        if (!objet(contrat)) throw new Error('Contrat illisible');
        blobs[empreinte] = [...new Set([...collecterReferences(sansEchantillon(contrat))]
          .map(cheminDeReference).filter((token): token is string => token !== null))];
      }
      for (const token of blobs[empreinte]) (parToken[token] ??= []).push(chemin);
    }
    await ranger();
    return { etat: 'lu', parToken: { ...parToken } };
  } catch {
    // Sans la liste, `blobs` est vide : le ranger effacerait les références déjà lues.
    if (listeLue) await ranger();
    return { etat: 'arretee', cause: 'forge' };
  }
}
