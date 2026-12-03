/**
 * Le parcours complet du banc des pièces : tirage d'un composant, export par le moteur sur le double de Figma, résolution par le kit,
 * comparaison au modèle de vérité, réduction de chaque écart non couvert. Le test du banc et `npm run banc:pieces` l'appellent tous deux.
 *
 * Chaque tirage est jugé, pièces internes comprises : le contrat publié est le contrat 15.0, et le kit résout les renvois des pièces.
 */
import { graineDe } from '../../../kit/tests/stress/commun/prng';
import { comparer, type Ecart } from '../../../plugin-socle/tests/generateur/comparateur';
import { tirerSpec } from '../../../plugin-socle/tests/generateur/generateur';
import { genererComposantAPieces } from '../../../plugin-socle/tests/generateur/pieces';
import { adressesDesOccurrences, renduLu, variantsDuContrat } from '../../../plugin-socle/tests/generateur/lecture';
import { reduireLeDocumentDuBanc, signatureDEcart } from '../../../plugin-socle/tests/generateur/reductionDuBanc';
import type { DocumentGenere } from '../../../plugin-socle/tests/generateur/types';
import { renduAttendu, variantsDeLHote } from '../../../plugin-socle/tests/generateur/verite';
import { exporterLeDocument } from './documentDuBanc';
import { ecartsDesConstatsDuDessin } from '../lois';
import { ecartsDesArguments, ecartsDesDefinitions } from './qualiteDesProps';
import { verifierLElision } from './elisionDuBanc';
import { ecartsDesEchantillonsEtEtats } from './echantillonsEtEtats';

/** Les écarts non couverts d'un document : chaque variant de l'hôte, rendu attendu contre rendu lu dans le contrat exporté. */
export async function ecartsDuDocument(doc: DocumentGenere): Promise<Ecart[]> {
  const { contrat } = await exporterLeDocument(doc);
  return ecartsDeLaSortie(doc, contrat);
}

/** Le jugement d'une sortie, séparé de l'acquisition pour éprouver les constats avant la publication 15.0. */
export function ecartsDeLaSortie(doc: DocumentGenere, contrat: any): Ecart[] {
  const pertes = contrat.meta?.diagnostics ?? [];
  verifierLElision(contrat);
  const ecarts: Ecart[] = ecartsDesConstatsDuDessin(doc, contrat);
  ecarts.push(...ecartsDesEchantillonsEtEtats(doc, contrat));
  if (aUnePieceInterne(doc)) ecarts.push(...ecartsDesDefinitions(doc, contrat), ...ecartsDesArguments(doc, contrat));
  const publies = variantsDuContrat(contrat);
  for (const variant of variantsDeLHote(doc)) {
    if (!publies.includes(variant)) {
      ecarts.push({ variant, identite: '(variant)', champ: 'calque', attendu: 'publié', lu: 'absent', normatif: true });
      continue;
    }
    // Le variant de l'hôte s'arrête aux pièces, comme le modèle (§2.3) ; chaque occurrence se juge ensuite à part, pièce ouverte.
    ecarts.push(...comparer(renduAttendu(doc, { variant }), renduLu(contrat, variant, undefined, { piecesEnFeuilles: true }), pertes));
    for (const adresse of adressesDesOccurrences(contrat, variant)) {
      const occurrence = { adresse };
      ecarts.push(...comparer(renduAttendu(doc, { variant, occurrence }), renduLu(contrat, variant, occurrence), pertes));
    }
  }
  return ecarts;
}

export const aUnePieceInterne = (doc: DocumentGenere): boolean => doc.spec.anatomie.includes('piece-interne');

export interface CasEnEcart {
  /** Rang du tirage dans la série, et sa graine : `genererComposantAPieces(graine, tirerSpec(graine, rang))` le refait. */
  rang: number;
  graine: number;
  ecarts: Ecart[];
  /** Une exception de l'export ou de la lecture, au lieu d'écarts. */
  erreur?: string;
}

export interface EcartReduit {
  signature: string;
  champ: string;
  /** Les rangs des tirages qui rendent cette signature. */
  rangs: number[];
  graine: number;
  ecart: Ecart;
  avant: { calques: number; variables: number };
  apres: { calques: number; variables: number };
  document: DocumentGenere;
}

export interface ResultatDuBanc {
  graine: number;
  nombre: number;
  dureeMs: number;
  juges: number;
  enEcart: CasEnEcart[];
  reduits: EcartReduit[];
}

export interface OptionsDuBanc {
  graine: number;
  nombre: number;
  reduire?: boolean;
  /** Un tirage à pièces sur trois (selon sa graine), la pièce porte 90 variantes. Absent, les tirages sont ceux de la graine habituelle. */
  grandsJeux?: boolean;
  /** Chaque tirage reçoit une pièce interne : le tirage ordinaire n'en donne qu'à 5 %. Absent, les tirages sont ceux de la graine habituelle. */
  piecesSeules?: boolean;
}

export const graineDuTirage = (graine: number, rang: number): number => graineDe(graine, `cas-${rang}`);

export async function lancerLeBanc(options: OptionsDuBanc): Promise<ResultatDuBanc> {
  const { graine, nombre } = options;
  if (!Number.isInteger(graine) || !Number.isInteger(nombre) || nombre < 1) throw new Error('Graine entière et nombre positif requis.');
  const debut = performance.now();
  const resultat: ResultatDuBanc = { graine, nombre, dureeMs: 0, juges: 0, enEcart: [], reduits: [] };
  const temoins = new Map<string, { doc: DocumentGenere; ecart: Ecart; graine: number; rangs: number[] }>();
  for (let rang = 0; rang < nombre; rang++) {
    const sousGraine = graineDuTirage(graine, rang);
    const spec = tirerSpec(sousGraine, rang);
    if (options.piecesSeules && !spec.anatomie.includes('piece-interne')) spec.anatomie = [...spec.anatomie, 'piece-interne'];
    const doc = genererComposantAPieces(sousGraine, spec, { grandJeu: options.grandsJeux && sousGraine % 3 === 0 });
    resultat.juges++;
    let ecarts: Ecart[];
    try {
      ecarts = await ecartsDuDocument(doc);
    } catch (erreur) {
      resultat.enEcart.push({ rang, graine: sousGraine, ecarts: [], erreur: String((erreur as Error).stack ?? erreur).split('\n').slice(0, 4).join(' | ') });
      continue;
    }
    if (!ecarts.length) continue;
    resultat.enEcart.push({ rang, graine: sousGraine, ecarts });
    for (const ecart of ecarts) {
      const signature = signatureDEcart(ecart);
      const connu = temoins.get(signature);
      if (connu) connu.rangs.push(rang);
      else temoins.set(signature, { doc: structuredClone(doc), ecart, graine: sousGraine, rangs: [rang] });
    }
  }
  if (options.reduire !== false) {
    for (const [signature, t] of temoins) {
      const r = await reduireLeDocumentDuBanc(t.doc, t.ecart, ecartsDuDocument);
      resultat.reduits.push({ signature, champ: t.ecart.champ, rangs: t.rangs, graine: t.graine, ecart: t.ecart, avant: r.avant, apres: r.apres, document: r.document });
    }
  }
  resultat.dureeMs = Math.round(performance.now() - debut);
  return resultat;
}

/** Le résumé en lignes : les comptes, puis chaque écart réduit avec sa graine et son champ. */
export function resumerLeBanc(r: ResultatDuBanc): string[] {
  const lignes = [`Banc des pièces : graine ${r.graine}, ${r.nombre} tirages, ${(r.dureeMs / 1000).toFixed(1)} s.`];
  lignes.push(`Jugés : ${r.juges}. Tirages en écart non couvert : ${r.enEcart.length}.`);
  for (const c of r.enEcart.filter((c) => c.erreur)) lignes.push(`Exception, tirage ${c.rang} (graine ${c.graine}) : ${c.erreur}`);
  for (const e of r.reduits) {
    lignes.push(`Écart ${e.signature} : champ ${e.champ}, ${e.rangs.length} tirage(s), premier rang ${e.rangs[0]} (graine ${e.graine}), réduit de ${e.avant.calques} à ${e.apres.calques} calques.`);
    lignes.push(`  attendu ${JSON.stringify(e.ecart.attendu)} ; lu ${JSON.stringify(e.ecart.lu)} ; calque ${e.ecart.identite}`);
  }
  return lignes;
}
