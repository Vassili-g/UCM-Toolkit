/**
 * Les textes des constats à faire dans Figma du panneau des constats : les boutons, les titres et les libellés d'Architect. La phrase de
 * chaque constat, sa conséquence et son geste sont dans le kit (`TEXTES_DES_CONSTATS`, `controles/textesDesConstats.ts`) : ce catalogue les
 * reprend, sans les écrire une seconde fois.
 */
import { TEXTES_DES_CONSTATS } from '@ucm-kit/core/controles';
import type { TextesDeCarte } from 'ucm-plugin-socle/src/ui/CarteDeConstat';

export const TEXTES_IGNORES = {
  // Les mots que la carte commune du socle ne porte pas (`TextesDeCarte`, `ui/CarteDeConstat.ts`) : la tête d'un gabarit, un état, « ⋯ ».
  carteDeConstat: {
    gabarits: { correction: 'Correction', modele: 'Correction par modèle', question: 'Question' },
    etats: { appliquee: 'Appliquée', annulee: 'Annulée dans Figma', 'plus-tard': 'Plus tard', perimee: 'À relire', ignoree: 'Ignoré dans ce fichier' },
    plusDActions: 'Plus d’actions',
    toutCocher: 'Tout cocher',
    seuilTenu: 'seuil tenu',
    sousLeSeuil: 'sous le seuil',
    exempleDeBouton: 'Bouton',
  } satisfies TextesDeCarte,
  // La section Informations : ce que l'analyse n'a pas mesuré. Ses lignes ne sont pas des constats.
  informationsDuPanneau: {
    ...TEXTES_DES_CONSTATS.informationsDuPanneau,
    titre: 'Informations',
  },
  aFaireDuComposant: {
    ...TEXTES_DES_CONSTATS.aFaireDuComposant,
    ignores: 'Ignorés',
    ignorer: 'Ignorer',
    ignorerCeLayer: 'Ignorer ce layer',
    nePlusIgnorer: 'Ne plus ignorer',
    ignoreDansCeFichier: 'Ignoré dans ce fichier. ',
    ignorerCeConstat: (phrase: string): string => `Ignorer : ${phrase}`,
    nePlusIgnorerCeConstat: (phrase: string): string => `Ne plus ignorer : ${phrase}`,
    layer: (nom: string, enTete: boolean): string => `${enTete ? 'Layer' : 'layer'} ${nom}`,
    aliasAModifier: 'Alias à modifier',
    seuilSeul: (seuil: string): string => `seuil ${seuil}`,
    titresDeMesure: { gauche: 'Mode', apercu: 'Aperçu', contraste: 'Contraste', seuil: 'Seuil' },
    paireAujourdhui: 'Aujourd’hui',
    paireACreer: 'À créer',
    pairePrevu: 'Attendu par UCM',
    noteDeMesure: 'Ces mesures portent sur le dessin du composant dans Figma.',
    noteDeMesureAvecLimite: 'Ces mesures portent sur le dessin du composant dans Figma. Elles ne prouvent pas la conformité de l’interface livrée.',
    proposerLesLiaisons: 'Proposer les liaisons',
    proposerLesLiaisonsDe: (phrase: string): string => `Proposer les liaisons : ${phrase}`,
    modeleLayer: 'Layer',
    modeleToken: 'Token dans le modèle',
  },
};
