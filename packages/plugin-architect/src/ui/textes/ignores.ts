/**
 * Les textes des constats à faire dans Figma du panneau des constats : les boutons, les titres et les libellés d'Architect. La phrase de
 * chaque constat, sa conséquence et son geste sont dans le kit (`TEXTES_DES_CONSTATS`, `controles/textesDesConstats.ts`) : ce catalogue les
 * reprend, sans les écrire une seconde fois.
 */
import { TEXTES_DES_CONSTATS } from '@ucm-kit/core/controles';
import { TEXTES_DE_CARTE_FR } from 'ucm-plugin-socle/src/ui/textesDeCarte';
import { TEXTES_STRUCTURE } from './structure';

export const TEXTES_IGNORES = {
  // Les mots que la carte commune du socle ne porte pas (`TextesDeCarte`, `ui/CarteDeConstat.ts`) : la tête d'un gabarit, un état, « ⋯ ».
  carteDeConstat: TEXTES_DE_CARTE_FR,
  // La section Informations : ce que l'analyse n'a pas mesuré. Ses lignes ne sont pas des constats.
  informationsDuPanneau: {
    ...TEXTES_DES_CONSTATS.informationsDuPanneau,
    titre: 'Informations',
  },
  aFaireDuComposant: {
    ...TEXTES_DES_CONSTATS.aFaireDuComposant,
    ignores: 'Ignorés',
    ignorer: 'Ignorer',
    justification: 'Justification',
    aideDeJustification: "Expliquez pourquoi ce constat ne s'applique pas à ce fichier.",
    justificationVide: 'Écrivez une justification pour ignorer ce constat.',
    ignorerCeLayer: 'Ignorer ce layer',
    nePlusIgnorer: 'Ne plus ignorer',
    ignoreDansCeFichier: 'Ignoré dans ce fichier. ',
    ignorerCeConstat: (phrase: string): string => `Ignorer : ${phrase}`,
    nePlusIgnorerCeConstat: (phrase: string): string => `Ne plus ignorer : ${phrase}`,
    // Garder : le constat devine une intention (oubli ou choix voulu) ; le designer dit qu'il garde la couleur, sans rien écrire.
    gardes: 'Gardés tels quels',
    garderCetteCouleur: 'Garder cette couleur',
    garderTelQuel: TEXTES_STRUCTURE.aliasAttendu.garderTelQuel,
    cEstVoulu: 'C’est voulu',
    siCEstVoulu: 'Si c’est voulu, cliquez sur « C’est voulu ».',
    garderLaCouleurDuComposantInterne: 'Garder la couleur du composant interne',
    garderLaCouleurDe: (composant: string): string => (composant === 'Icon' ? "Garder la couleur d'Icon" : `Garder la couleur de ${composant}`),
    garderCeConstat: (libelle: string, phrase: string): string => `${libelle} : ${phrase}`,
    nePlusGarder: 'Ne plus garder',
    nePlusGarderCeConstat: (phrase: string): string => `Ne plus garder : ${phrase}`,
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
