/**
 * Point d'entrée du sandbox d'UCM Palettes : ouvre l'interface, lit l'état du
 * fichier et route les demandes de l'interface.
 *
 * Le routage n'a qu'une porte par geste d'écriture ([ARC-14]) : « ranger la
 * recette », « dessiner », « retirer un cadre », « choisir la page »,
 * « écrire les variables », « ranger la destination », « retirer les
 * variables », « reprendre une palette », « copier une palette » et « passer
 * au format du plugin ». La marque de nommage, rangée à l'ouverture sans geste
 * du designer, est la seule exception
 * (`packages/plugin-palettes/invariants/ecriture.md`).
 */
import { rangerLaMarqueDeNommage } from './ecriture/marque';
import { choisirLaPage, dessinerLaRecetteRangee, retirerLeCadre, type ResultatDuDessin } from './ecriture/planche';
import { rangerRecette } from './ecriture/recette';
import { convertirLaReprise, copierLaPalette, ecrireLesVariables, rangerLaDestination, reprendreLaPalette, retirerLesVariables } from './ecriture/variables';
import { TAILLE_PAR_DEFAUT, creerRedimensionnement, lireTaille } from './fenetre';
import { lireEtat, lireLaPlanche } from './lecture';
import { lireLesBibliotheques, lireLesCouplesDeNommage, lireLesVariablesDuFichier } from './lectureDesVariables';
import type { PluginMessage, UiRequest } from './messages';
import { voirSurLaPlanche } from './navigation';
import { creerPreferences } from './preferences';
import { creerFileDuDocument } from './fileDuDocument';
import type { Bibliotheques } from './variables/bibliotheques';
import { raisonSansNommeur } from './variables/nommeur';

rangerLaMarqueDeNommage(figma);

const preferences = creerPreferences(figma.clientStorage);
const dansLeDocument = creerFileDuDocument();

/*
 * `showUI` part tout de suite à la taille par défaut, puis la fenêtre reprend
 * la taille rangée : `clientStorage` est asynchrone.
 */
figma.showUI(__html__, {
  themeColors: false,
  width: TAILLE_PAR_DEFAUT.largeur,
  height: TAILLE_PAR_DEFAUT.hauteur,
});
const fenetre = creerRedimensionnement((taille) => figma.ui.resize(taille.largeur, taille.hauteur));
fenetre.poser(TAILLE_PAR_DEFAUT);
void lireTaille().then(fenetre.poserLue);

/** Porte typée unique vers l'interface. */
function versUi(message: PluginMessage): void {
  figma.ui.postMessage(message);
}

/**
 * Les collections des bibliothèques activées ([VAR-14]). Figma les rend par
 * une lecture par collection : elles se lisent au premier état, puis à
 * « Synchroniser », et le sandbox les garde entre deux.
 */
let bibliotheques: Bibliotheques | null = null;
const raisonsDeNommageJournalisees = new Set<string>();

async function envoyerEtat(demande: number, toutesLesPages: boolean): Promise<void> {
  if (bibliotheques === null || toutesLesPages) bibliotheques = await lireLesBibliotheques(figma);
  const variables = await lireLesVariablesDuFichier(figma, bibliotheques);
  const donnees = variables.nommage ?? { couples: lireLesCouplesDeNommage(figma.root), collections: [], variables: [] };
  const collection = variables.suivi.destination.collection;
  const raison = raisonSansNommeur(donnees, collection);
  if (raison && !raisonsDeNommageJournalisees.has(raison)) {
    console.info('[UCM Palettes] Nommage ignoré :', raison);
    raisonsDeNommageJournalisees.add(raison);
  }
  versUi({ type: 'etat', demande, ...lireEtat(figma.root), planche: await lireLaPlanche(figma, toutesLesPages), variables });
}

const messageDe = (erreur: unknown): string => (erreur instanceof Error ? erreur.message : String(erreur));

/** L'issue du geste, ou celle qu'un refus de Figma lui donne : l'interface attend une réponse à chaque demande. */
async function repondreAuRefus<T>(geste: () => Promise<T> | T, refus: (message: string) => T): Promise<T> {
  try {
    return await geste();
  } catch (erreur) {
    return refus(messageDe(erreur));
  }
}

async function traiterMessage(message: UiRequest): Promise<void> {
  if (message.type === 'lire-langue') {
    versUi({ type: 'langue', langue: await preferences.lire(), sections: await preferences.lireLesSections() });
    return;
  }
  if (message.type === 'ranger-langue') {
    versUi({ type: 'langue-rangee', selection: message.selection, reussie: await preferences.ranger(message.langue) });
    return;
  }
  if (message.type === 'ranger-sections') {
    await preferences.rangerLesSections(message.sections);
    return;
  }
  if (message.type === 'lire-etat') {
    try {
      await envoyerEtat(message.demande, message.recherche === 'fichier');
    } catch (erreur) {
      versUi({ type: 'etat-refuse', demande: message.demande, message: messageDe(erreur) });
    }
    return;
  }

  if (message.type === 'ranger-recette') {
    versUi({ type: 'rangement', demande: message.demande, issue: await repondreAuRefus(() => rangerRecette(figma, message.recette, message.empreinteLue), () => ({ issue: 'invalide', refus: [] })) });
    return;
  }

  if (message.type === 'dessiner') {
    const resultat = await repondreAuRefus<ResultatDuDessin>(
      () => dessinerLaRecetteRangee(figma, message, (fait, total, nom) => versUi({ type: 'progression', demande: message.demande, fait, total, nom })),
      (texte) => ({ issue: 'interrompue', palette: message.palettes[0] ?? '', message: texte, dessines: 0 }),
    );
    versUi({ type: 'dessin', demande: message.demande, resultat });
    return;
  }

  if (message.type === 'retirer-cadre') {
    versUi({ type: 'retrait', demande: message.demande, issue: await repondreAuRefus(() => retirerLeCadre(figma, message), () => ({ issue: 'refuse' })) });
    return;
  }

  if (message.type === 'choisir-page') {
    versUi({ type: 'page-choisie', demande: message.demande, issue: await repondreAuRefus(() => choisirLaPage(figma, message), (texte) => ({ issue: 'interrompue', message: texte, deplaces: 0 })) });
    return;
  }

  if (message.type === 'ecrire-variables') {
    versUi({ type: 'variables-ecrites', demande: message.demande, resultat: await ecrireLesVariables(figma, message) });
    return;
  }

  if (message.type === 'ranger-destination') {
    versUi({ type: 'destination-rangee', demande: message.demande, issue: await rangerLaDestination(figma, message.destination) });
    return;
  }

  if (message.type === 'retirer-variables') {
    versUi({ type: 'variables-retirees', demande: message.demande, issue: await retirerLesVariables(figma, message) });
    return;
  }

  if (message.type === 'reprendre-palette') {
    versUi({ type: 'reprise', demande: message.demande, issue: await reprendreLaPalette(figma, message) });
    return;
  }

  if (message.type === 'copier-palette') {
    versUi({ type: 'copie', demande: message.demande, issue: await copierLaPalette(figma, message) });
    return;
  }

  if (message.type === 'convertir-reprise') {
    versUi({ type: 'reprise-convertie', demande: message.demande, issue: await convertirLaReprise(figma, message) });
    return;
  }

  if (message.type === 'voir-sur-la-planche') {
    await voirSurLaPlanche(figma, message.page, message.cadres);
    return;
  }

  if (message.type === 'resize') await fenetre.demander(message);
}

figma.ui.onmessage = async (message: UiRequest) => {
  if (!message || typeof message.type !== 'string') return;
  if ('demande' in message) await dansLeDocument(() => traiterMessage(message));
  else await traiterMessage(message);
};
