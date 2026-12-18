/**
 * La barre du haut : le produit, la bascule entre l'explorateur de tokens et
 * la vue composant, puis les gestes du mode. Le mode Tokens montre Actualiser,
 * Annuler et Configuration, qui portent sur le relevé et sur les noms des
 * variables. Le mode Composant n'a ni logo ni nom : il montre Analyser
 * (Actualiser après la première analyse, grisé quand Figma ne sélectionne aucun
 * composant), le bouton Constats qui ouvre le panneau, et Configuration, ces
 * deux derniers sans leur mot. Analyser reste visible en structure libre. Configuration est une bascule.
 */
import { creerBascule } from 'ucm-plugin-socle/src/ui/Bascule';
import { creerPastilleDeCompte } from 'ucm-plugin-socle/src/ui/Alerte';
import { createSettingsButton, creerBoutonIcone } from 'ucm-plugin-socle/src/ui/EnTete';
import { creerSvgDuSigne } from 'ucm-plugin-socle/src/ui/Signe';
import type { Disposition } from '../fenetre';
import type { Constat } from '../messages/commun';
import type { Application, Composant } from './application';
import { aDesLiaisonsPreparees, calculEnCours, aPreparer, libraryAChoisir, selectionSurLAnalyse, tonLePlusGrave } from './composant/analyse';
import { estUneInformation } from './panneau/elements';
import { pointsDeLAnalyse } from './panneau/points';
import { TEXTES } from './textes';

export function creerBarre(app: Application): Composant {
  const element = document.createElement('header');
  element.className = 'barre';

  const produit = document.createElement('div');
  produit.className = 'produit';
  const logo = document.createElement('span');
  logo.className = 'logo';
  logo.textContent = TEXTES.marque;
  logo.setAttribute('aria-hidden', 'true');
  const nom = document.createElement('h1');
  nom.className = 'produit-nom';
  nom.textContent = TEXTES.produit;
  produit.append(logo, nom);

  const bascule = creerBascule<Disposition>({
    etiquette: TEXTES.modes.etiquette,
    choix: [
      { valeur: 'large', libelle: TEXTES.modes.noms.large, infobulle: TEXTES.modes.aides.large },
      { valeur: 'etroite', libelle: TEXTES.modes.noms.etroite, infobulle: TEXTES.modes.aides.etroite },
    ],
    auClic: (disposition) => app.changerDisposition(disposition),
  });
  for (const [disposition, bouton] of bascule.boutons) bouton.dataset.mode = disposition;

  const lecture = document.createElement('div');
  lecture.className = 'barre-lecture';

  const actualiser = creerBoutonIcone('synchroniser', {
    etiquette: TEXTES.actualiser,
    infobulle: TEXTES.actualiserAide,
    texte: TEXTES.actualiser,
  }, () => app.actualiser());

  const annuler = document.createElement('button');
  annuler.type = 'button';
  annuler.className = 'bouton-discret';
  annuler.textContent = TEXTES.annuler;
  annuler.addEventListener('click', () => app.annulerLecture());

  const configuration = createSettingsButton(() => app.ouvrirLaConfiguration(), {
    etiquette: TEXTES.configuration,
    infobulle: TEXTES.configurationAide,
    texte: TEXTES.configuration,
  });

  const analyser = document.createElement('button');
  analyser.type = 'button';
  analyser.className = 'btn btn-compact';
  analyser.title = TEXTES.analyserAide;
  const analyserTexte = document.createElement('span');
  analyser.append(analyserTexte);
  // Le bouton se lit Actualiser une fois le composant analysé. Le clic reprend l'analyse retenue après validation ; seul
  // Maj+clic force la reconstruction complète, qui ignore tout résultat retenu.
  analyser.addEventListener('click', (evenement) => {
    const analyse = app.etat.analyse;
    const dejaAnalyse = analyse !== null && !calculEnCours(analyse) && selectionSurLAnalyse(analyse, app.etat.composant.selection?.id ?? null);
    app.analyser(dejaAnalyse && (evenement as MouseEvent).shiftKey === true ? 'actualiser' : 'analyser');
  });

  const constats = document.createElement('button');
  constats.type = 'button';
  constats.className = 'btn btn-secondary btn-compact bouton-panneau';
  constats.setAttribute('aria-label', TEXTES.constats);
  const constatsTexte = document.createElement('span');
  constatsTexte.textContent = TEXTES.constats;
  let pastille: HTMLElement | null = null;
  constats.append(creerSvgDuSigne('panneau-lateral', 14), constatsTexte);
  constats.addEventListener('click', () => app.basculerLePanneau());

  lecture.append(actualiser, annuler, analyser, constats, configuration);
  element.append(produit, bascule.element, lecture);

  return {
    element,
    mettreAJour() {
      const { etat } = app;
      bascule.poser(etat.disposition);
      const composant = etat.disposition === 'etroite';
      produit.hidden = composant;
      const enCours = etat.lecture.statut === 'en-cours';
      actualiser.hidden = composant;
      annuler.hidden = composant || !enCours;
      actualiser.disabled = enCours;
      analyser.hidden = !composant;
      constats.hidden = !composant;
      const analyse = etat.analyse;
      const analyseEnCours = analyse !== null && calculEnCours(analyse);
      // Une autre sélection appelle une nouvelle analyse : le bouton se relit Analyser, même si le panneau garde l'ancienne.
      const dejaAnalyse = analyse !== null && !analyseEnCours && selectionSurLAnalyse(analyse, etat.composant.selection?.id ?? null);
      analyser.classList.toggle('btn-primary', !dejaAnalyse);
      analyser.classList.toggle('btn-secondary', dejaAnalyse);
      analyserTexte.textContent = dejaAnalyse ? TEXTES.actualiser : TEXTES.analyser;
      const sansComposant = etat.composant.selectionConnue && etat.composant.selection === null;
      analyser.title = sansComposant ? TEXTES.selectionnerUnComposant : dejaAnalyse ? TEXTES.actualiserLAnalyseAide : TEXTES.analyserAide;
      // Pas de relance pendant une analyse ni pendant l'écriture d'un lot ; sans library choisie, l'analyse n'a rien à lire, même pour Actualiser.
      analyser.disabled = sansComposant || analyseEnCours || (analyse?.ecriture ?? null) !== null || libraryAChoisir(etat);
      constatsTexte.hidden = composant;
      constats.setAttribute('aria-pressed', String(etat.panneau.ouvert));
      constats.title = etat.panneau.ouvert ? TEXTES.constatsFermer : TEXTES.constatsOuvrir;
      // Le nombre est celui des points du panneau. Le ton vient du constat le plus grave : la carte « sans tokens » compte comme un constat à corriger, la carte des liaisons préparées comme une information, et les lignes de la section Informations ne comptent pas.
      const constatsDuPanneau: Array<Pick<Constat, 'type'>> = analyse === null ? [] : [...analyse.constats.filter((constat) => !estUneInformation(constat)), ...(aPreparer(analyse) ? [{ type: 'corriger' as const }] : []), ...(aDesLiaisonsPreparees(analyse) ? [{ type: 'info' as const }] : [])];
      const nombre = analyse && !analyseEnCours ? pointsDeLAnalyse(etat, etat.composant.lecture, analyse) : 0;
      const ton = analyse ? tonLePlusGrave(constatsDuPanneau) : null;
      pastille?.remove();
      pastille = nombre > 0 && ton ? creerPastilleDeCompte(nombre, ton) : null;
      if (pastille) constats.append(pastille);
      const motDeLaConfiguration = configuration.querySelector('span');
      if (motDeLaConfiguration) motDeLaConfiguration.hidden = composant;
      configuration.setAttribute('aria-label', TEXTES.configuration);
      configuration.setAttribute('aria-pressed', String(app.configurationOuverte()));
    },
  };
}
