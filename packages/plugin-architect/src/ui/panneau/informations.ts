/**
 * Ce que la section Informations du panneau montre d'un constat `info` : sa phrase et sa ligne de lieu. Le calcul ne touche pas au DOM.
 * Une information dit ce que l'analyse n'a pas pu ou pas voulu mesurer ; elle n'a ni sévérité, ni statut, ni geste. La phrase est une
 * chaîne où les mots entre accents graves sont cités en code, comme celle d'un constat à faire dans Figma.
 *
 * Le kit rend huit sortes d'information : les variants désactivés exclus du contraste (C53), une limite de lecture du contraste (C49,
 * C50), le fond de repli pris sur la page Figma (C49, C50), la borne des combinaisons de modes (C49) et une icône que les règles ne pilotent pas
 * (C67, cause `icone-non-pilotee` ; la cause `icones-permises-non-lues` reste dans le rapport), un texte à plusieurs text styles (C64), une pièce interne analysée seule (C85) et une propriété de variant à une
 * seule valeur ou au nom par défaut de Figma (C63). Un autre constat `info` garde la phrase qu'il porte, ou une phrase générique.
 */
import type { Constat } from '../../messages/commun';
import { lieuDe, nomsDesVariants, morceauxAvecMentions, phraseAplatie, type MorceauDeTexte, type ContexteDAFaire } from '../ignores/modele';
import type { MorceauDeLieu } from '../composant/variants';
import type { Mention } from '@ucm-kit/core/referentiel';
import { lireLaMentionDuLayer } from '../../mentionsDesConstats';
import { mentionDesModes, mentionDesVariants, mentionDUneVariante, mentionDuLayerNomme } from '../mentions';
import { citationDeMention } from '../textes/commun';
import { TEXTES } from '../textes';

const T = TEXTES.informationsDuPanneau;
const TA = TEXTES.aFaireDuComposant;

export interface LigneDInformation {
  readonly constat: Constat;
  readonly phrase: string;
  readonly morceaux?: readonly MorceauDeTexte[];
  readonly composant?: string;
  /** La ligne de lieu ; vide quand l'information ne désigne aucun variant ni layer. */
  readonly lieu: readonly MorceauDeLieu[];
}

const texte = (valeur: string | number | undefined): string | null => (typeof valeur === 'string' && valeur !== '' ? valeur : typeof valeur === 'number' ? String(valeur) : null);

/** Repli quand le kit ne donne pas `faits.ecriture` : l'état exclu, écrit comme les variants l'écrivent (`Disabled`), pris dans le premier variant dont la valeur est « disabled ». */
function etatExclu(constat: Constat, contexte: ContexteDAFaire): string {
  for (const nom of nomsDesVariants(constat, contexte)) {
    for (const paire of nom.split(', ')) {
      const valeur = paire.slice(paire.indexOf('=') + 1);
      if (valeur.toLowerCase() === 'disabled') return valeur;
    }
  }
  return 'Disabled';
}

/** Le total de paires, sans passer par un nombre : le kit rend un compte plus grand que 2^53 en chiffres. */
function total(mesurees: string | number | undefined, nonMesurees: string): string {
  try {
    return String(BigInt(nonMesurees) + BigInt(texte(mesurees) ?? '0'));
  } catch {
    return nonMesurees;
  }
}

export function ligneDInformation(constat: Constat, contexte: ContexteDAFaire): LigneDInformation {
  const mentions: Mention[] = [];
  const citer = (mention: Mention): string => { mentions.push(mention); return citationDeMention(mentions.length - 1); };
  const ligne = contenuDInformation(constat, contexte, citer);
  return { ...ligne, composant: contexte.composant, phrase: phraseAplatie(ligne.phrase, mentions), morceaux: morceauxAvecMentions(ligne.phrase, mentions) };
}

function contenuDInformation(constat: Constat, contexte: ContexteDAFaire, citer: (mention: Mention) => string): LigneDInformation {
  const { faits } = constat;
  const layer = (nom: string): string => citer(lireLaMentionDuLayer(faits)?.segments.at(-1)?.texte === nom ? lireLaMentionDuLayer(faits)! : mentionDuLayerNomme(nom));
  const variante = (nom: string): string => { const mention = mentionDUneVariante(contexte.composant, contexte.variants, nom); return mention === null ? nom : citer(mention); };
  const modes = (nom: string | null): string | null => { const mention = mentionDesModes(nom); return mention === null ? null : citer(mention); };
  const calque = texte(faits.calque) === null ? null : layer(texte(faits.calque)!);
  const sansLayer = (phrase: string): LigneDInformation => ({ constat, phrase, lieu: lieuDe(constat, contexte, { sansLayer: true }) });
  if (constat.code === 'C53') {
    const nombre = typeof faits.variantsExclus === 'number' ? faits.variantsExclus : 1;
    const ecriture = texte(faits.ecriture) ?? etatExclu(constat, contexte);
    const paire = mentionDUneVariante(contexte.composant, contexte.variants, ecriture);
    const mention = paire ?? (constat.variants.length === nombre ? mentionDesVariants(contexte.composant, contexte.variants, nomsDesVariants(constat, contexte)) : null);
    return sansLayer(T.variantsExclus(ecriture, nombre, mention === null ? undefined : citer(mention)));
  }
  // Les deux informations de C31 portent `faits.genre` : un variant absent (type `verifier`) y porte ses paires, dont un axe pourrait s'appeler `genre`.
  if (constat.code === 'C31' && faits.genre === 'au-dela-de-la-borne') return sansLayer(TA.variantsAuDelaDeLaBorne(Number(faits.variants), Number(faits.combinaisons)));
  if (constat.code === 'C31' && faits.genre === 'et-autres') return sansLayer(TA.variantsAbsentsRestants(Number(faits.autres)));
  if (constat.code === 'C85') return sansLayer(T.pieceInterne);
  if (constat.code === 'C42' && faits.genre === 'premier-variant-hors-budget') return sansLayer(T.premierVariantHorsBudget(Number(faits.layers), Number(faits.budget)));
  if (constat.code === 'C63' && faits.genre === 'cible-inaccessible') return sansLayer(T.cibleInaccessible(texte(faits.collection) ?? '', Number(faits.cibles), Number(faits.alias)));
  if (constat.code === 'C63' && faits.genre === 'propriete-par-defaut') {
    return { constat, phrase: T.proprieteParDefaut(texte(faits.propriete) ?? '', texte(faits.valeur), faits.nomParDefaut !== undefined), lieu: [] };
  }
  if (constat.code === 'C67' && faits.cause === 'icone-non-pilotee') return sansLayer(T.iconeNonPilotee(calque ?? ''));
  if (constat.code === 'C64' && faits.motif === 'styles-mixtes') return { constat, phrase: T.stylesMixtes(calque ?? ''), lieu: lieuDe(constat, contexte) };
  if (constat.code === 'C49' || constat.code === 'C50') {
    if (faits.cause === 'fond-de-repli') return { constat, phrase: T.fondDeRepli, lieu: lieuDe(constat, contexte) };
    if (faits.borne !== undefined) return { constat, phrase: T.pairesNonMesurees(texte(faits.combinaisonsNonMesurees) ?? '0', total(faits.combinaisonsMesurees, texte(faits.combinaisonsNonMesurees) ?? '0')), lieu: [] };
    const cause = texte(faits.cause);
    const raison = texte(faits.raison) ?? '';
    const champ = texte(faits.champ) ?? 'fills';
    if (faits.variante !== undefined && faits.cibles !== undefined && cause !== null) {
      return sansLayer(T.contrasteNonMesureDansLaVariante(
        variante(texte(faits.variante) ?? ''), Number(faits.cibles), (texte(faits.calques) ?? '').split(' / ').filter(Boolean).map(layer), cause, raison,
      ));
    }
    if (cause === 'mode-illisible') {
      const variable = texte(faits.variable);
      const variableLiee = texte(faits.variableLiee);
      if (variable !== null) return sansLayer(T.contrasteBloqueParVariable(
        variable, raison, modes(texte(faits.modesVariable) ?? texte(faits.modeVariable)), Number(faits.nombreDeMesures ?? 1),
      ));
      if (variableLiee !== null) return sansLayer(T.contrasteBloqueParAlias(variableLiee));
    }
    if (cause === 'fond-indetermine') {
      const phrase = T.contrasteBloqueParFond(champ, calque, raison, texte(faits.calqueDeFond) === null ? null : layer(texte(faits.calqueDeFond)!));
      if (phrase !== null) return sansLayer(phrase);
    }
    if (cause !== null) return sansLayer(T.contrasteNonMesure(champ, calque, cause));
  }
  const phrase = texte(faits.titre) ?? texte(faits.message) ?? TEXTES.aFaireDuComposant.sansPhrase(constat.code);
  return { constat, phrase, lieu: lieuDe(constat, contexte) };
}
