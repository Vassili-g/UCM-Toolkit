/**
 * La page Configuration, en deux onglets : Réglages (l'architecture du fichier, la library, en structure libre les collections des tokens
 * de composant, les collections analysées, l'export et l'import des règles du fichier) et Historique (le dernier renommage et le dernier import avec leur annulation, dans
 * `historique.ts`). Elle se met à jour à chaque bilan, qu'elle soit ouverte ou non.
 */
import { creerBascule } from 'ucm-plugin-socle/src/ui/Bascule';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { createOnglets } from 'ucm-plugin-socle/src/ui/Onglets';
import { createInterrupteur } from 'ucm-plugin-socle/src/ui/Interrupteur';
import type { Bilan, CollectionVue, ProtectionVue } from '../../messages/nomenclature';
import type { CollectionConfiguree, MessageDeConfiguration } from '../../messages/configuration';
import type { Coquille } from './coquille';
import type { MessageAAfficher } from './frontiere';
import { telecharger } from './telechargement';
import { ouvrirUneFeuilleDeConfirmation } from './aAppliquer';
import { creerHistorique } from './historique';
import { annonceDUneAnnulation, lignesDUneAnnulationNonVerifiee, texteDUneAnnulationRefusee } from './annonce';
import { lignesDeProtection } from './protection';
import { TEXTES } from '../textes/nomenclature';
import { versSandbox } from '../pont';

export interface ConfigurationMontee {
  recevoirConfiguration(message: MessageDeConfiguration): void;
  noterLaCreation(nombre: number, composant: string, journal: boolean): void;
  noterLeLotDeVariables(nombre: number): void;
  /** Passe à l'onglet Réglages et amène la section des collections des tokens de composant dans la vue ; elle se montre dès que le sandbox l'a annoncée. */
  montrerLesCollectionsDesTokens(): void;
}

/** La taille d'import que `estUiMessage` accepte (`src/messages.ts`) : au-delà, le sandbox ignore la demande. */
const LIMITE_D_IMPORT = 1_000_000;

interface LigneDeCollection {
  readonly id: string;
  readonly ligne: HTMLLabelElement;
  readonly case: HTMLInputElement;
  readonly nom: HTMLElement;
  readonly detail: HTMLElement;
}

function creerIntertitre(texte: string): HTMLElement {
  const titre = document.createElement('h2');
  titre.className = 'config-titre';
  titre.textContent = texte;
  return titre;
}

function creerLigneDeCollection(collection: Pick<CollectionVue, 'id'>, aChange: () => void): LigneDeCollection {
  const ligne = document.createElement('label');
  ligne.className = 'config-ligne';
  const caseACocher = document.createElement('input');
  caseACocher.type = 'checkbox';
  caseACocher.addEventListener('change', aChange);
  const nom = document.createElement('code');
  nom.className = 'config-nom';
  const detail = document.createElement('span');
  detail.className = 'config-detail';
  ligne.append(caseACocher, nom, detail);
  return { id: collection.id, ligne, case: caseACocher, nom, detail };
}

function poserLaCollection(ligne: LigneDeCollection, collection: Pick<CollectionVue, 'nom'>, analysee: boolean, detail: string): void {
  ligne.case.checked = analysee;
  ligne.nom.textContent = collection.nom;
  ligne.detail.textContent = detail;
}

/** Monte la page Configuration dans le conteneur de la coquille. */
export function monterConfiguration(coquille: Coquille, collerUnePreparation: () => void = () => {}): ConfigurationMontee {
  const { frontiere } = coquille;
  /** Les demandes de cette page : seules leurs réponses s'y affichent. */
  const demandes = new Set<number>();
  let demandeDExport: number | null = null;
  let demandeDAnnulation: number | null = null;
  let demandeDImport: number | null = null;
  let demandeDAnnulationDImport: number | null = null;
  let dernierRenommage: Bilan['dernierRenommage'] = null;
  let confirmation: { fermer(): void } | null = null;

  const message = document.createElement('div');
  message.className = 'etat-erreur';
  message.setAttribute('role', 'alert');
  message.hidden = true;

  function dire(...lignes: string[]): void {
    message.replaceChildren(...lignes.map((texte) => {
      const ligne = document.createElement('p');
      ligne.textContent = texte;
      return ligne;
    }));
    message.hidden = lignes.length === 0;
  }

  function suivre(demande: number): number {
    // La ligne verte d'une annulation disparaît à la demande suivante de la page.
    historique.reussite(null);
    demandes.add(demande);
    return demande;
  }

  let architectureEnVol: { readonly demande: number; readonly ucm: boolean } | null = null;
  const architecture = createInterrupteur('architecture-ucm', TEXTES.fichierUcm, TEXTES.aideArchitecture, (ucm) => {
    dire();
    architectureEnVol = { demande: suivre(frontiere.regle({ type: 'architecture', ucm })), ucm };
  });
  const etatArchitecture = document.createElement('p');
  etatArchitecture.className = 'subtitle';
  etatArchitecture.setAttribute('role', 'status');

  function poserLArchitecture(etat: Bilan['architecture'] | null): void {
    architecture.poser(architectureEnVol ? architectureEnVol.ucm : etat === 'ucm');
    architecture.bouton.disabled = etat === null;
    etatArchitecture.textContent = etat === 'illisible' ? TEXTES.architectureIllisible : etat === 'future' ? TEXTES.architectureFuture : '';
    etatArchitecture.hidden = etatArchitecture.textContent === '';
  }

  // Collections analysées.
  const sansCollection = document.createElement('p');
  sansCollection.className = 'subtitle';
  sansCollection.textContent = TEXTES.sansCollection;
  const liste = document.createElement('div');
  liste.className = 'config-liste';
  let lignes: LigneDeCollection[] = [];
  /**
   * Le dernier choix envoyé, tant que sa réponse n'est pas arrivée : un bilan d'une demande plus ancienne
   * ne recoche pas une case que le designer vient de décocher.
   */
  let choixEnVol: { readonly demande: number; readonly exclues: ReadonlySet<string> } | null = null;

  function configurer(): void {
    const exclues = lignes.filter((ligne) => !ligne.case.checked).map((ligne) => ligne.id);
    dire();
    choixEnVol = { demande: suivre(frontiere.configurer(exclues)), exclues: new Set(exclues) };
  }

  /** Sous la liste : chaque cause de protection présente, avec son nombre et son explication. */
  const causes = document.createElement('div');
  causes.className = 'config-protections';
  causes.hidden = true;

  function poserLesCauses(protections: readonly ProtectionVue[]): void {
    causes.hidden = protections.length === 0;
    causes.replaceChildren(...lignesDeProtection(protections).map((ligne) => {
      const bloc = document.createElement('div');
      bloc.className = 'config-protection';
      const nombre = document.createElement('p');
      nombre.textContent = ligne.nombre;
      const explication = document.createElement('p');
      explication.className = 'subtitle';
      explication.textContent = ligne.explication;
      bloc.append(nombre, explication);
      return bloc;
    }));
  }

  /** Garde les lignes, donc le focus de la case, tant que les collections sont les mêmes. */
  function poserLesCollections(collections: readonly CollectionVue[]): void {
    sansCollection.hidden = collections.length > 0;
    liste.hidden = collections.length === 0;
    const memes = collections.length === lignes.length && collections.every((collection, rang) => collection.id === lignes[rang].id);
    if (!memes) {
      lignes = collections.map((collection) => creerLigneDeCollection(collection, configurer));
      liste.replaceChildren(...lignes.map((ligne) => ligne.ligne));
    }
    collections.forEach((collection, rang) => poserLaCollection(lignes[rang], collection,
      choixEnVol ? !choixEnVol.exclues.has(collection.id) : collection.analysee, TEXTES.variablesEtProtegees(collection.nombre, collection.protegees)));
  }

  // Règles de ce fichier.
  const exporter = createButton({
    label: TEXTES.exporter,
    variant: 'secondary',
    compact: true,
    onClick: () => {
      dire();
      demandeDExport = suivre(frontiere.exporter());
    },
  });
  const fichier = document.createElement('input');
  fichier.type = 'file';
  fichier.accept = '.json,application/json';
  fichier.hidden = true;
  fichier.setAttribute('aria-label', TEXTES.choisirLeFichierDeRegles);
  fichier.addEventListener('change', () => {
    const choisi = fichier.files?.[0];
    fichier.value = '';
    if (!choisi) return;
    dire();
    void choisi.text().then(
      (texte) => {
        if (texte.length > LIMITE_D_IMPORT) dire(TEXTES.erreur['import-illisible']);
        else demandeDImport = suivre(frontiere.importer(texte));
      },
      () => dire(TEXTES.erreur['import-illisible']),
    );
  });
  const importer = createButton({ label: TEXTES.importer, variant: 'secondary', compact: true, onClick: () => fichier.click() });
  const reglesBoutons = document.createElement('div');
  reglesBoutons.className = 'config-boutons';
  reglesBoutons.append(exporter, importer, fichier);

  // Historique : le dernier renommage et le dernier import.
  function demanderLAnnulation(): void {
    if (!dernierRenommage || confirmation) return;
    const { reviennent } = dernierRenommage;
    confirmation = ouvrirUneFeuilleDeConfirmation({
      titre: TEXTES.confirmerLAnnulation(reviennent),
      corps: document.createElement('div'),
      libelleDuRetour: TEXTES.garderLesNoms,
      libelleDeLaConfirmation: TEXTES.remettreLesAnciensNoms,
      auRetour: () => {
        confirmation = null;
      },
      confirmer: () => {
        dire();
        demandeDAnnulation = suivre(frontiere.annulerLeDernier());
        synchroniserLesBoutons();
      },
    });
  }
  const historique = creerHistorique({
    annulerLeRenommage: demanderLAnnulation,
    annulerLImport: () => {
      dire();
      demandeDAnnulationDImport = suivre(frontiere.regle({ type: 'annuler-import' }));
      synchroniserLesBoutons();
    },
  });

  /** Un bouton d'annulation reste inactif tant que la réponse à sa demande n'est pas arrivée. */
  function synchroniserLesBoutons(): void {
    historique.bloquer({ renommage: demandeDAnnulation !== null, importe: demandeDAnnulationDImport !== null });
  }

  function section(...enfants: HTMLElement[]): HTMLElement {
    const bloc = document.createElement('div');
    bloc.className = 'config-section';
    bloc.append(...enfants);
    return bloc;
  }

  const librarySelect = document.createElement('select');
  librarySelect.className = 'input';
  librarySelect.setAttribute('aria-label', TEXTES.modeComposantLit);
  librarySelect.addEventListener('change', () => {
    const cle = librarySelect.value;
    if (cle) versSandbox({ type: 'ranger-library', cle });
  });
  const libraryAide = document.createElement('p');
  libraryAide.className = 'field-help';
  const libraryLine = document.createElement('div'); libraryLine.className = 'reglage-ligne';
  const libraryLabel = document.createElement('span'); libraryLabel.className = 'field-label'; libraryLabel.textContent = TEXTES.modeComposantLit;
  libraryLine.append(libraryLabel, librarySelect);
  const libraryReglage = document.createElement('div'); libraryReglage.className = 'reglage'; libraryReglage.append(libraryLine, libraryAide);
  const librarySection = section(creerIntertitre(TEXTES.libraryDeTokens), libraryReglage);
  libraryAide.hidden = true;

  // Collections des tokens de composant : seulement en structure libre, là où le sandbox envoie la liste.
  const titreDesCollectionsDeTokens = creerIntertitre(TEXTES.collectionsDesTokensDeComposant);
  titreDesCollectionsDeTokens.tabIndex = -1;
  const aideDesCollectionsDeTokens = document.createElement('p');
  aideDesCollectionsDeTokens.className = 'field-help';
  aideDesCollectionsDeTokens.textContent = TEXTES.collectionsDesTokensDeComposantAide;
  const sansCollectionDeVariables = document.createElement('p');
  sansCollectionDeVariables.className = 'subtitle';
  sansCollectionDeVariables.textContent = TEXTES.sansCollectionDeVariables;
  const listeDesCollectionsDeTokens = document.createElement('div');
  listeDesCollectionsDeTokens.className = 'config-liste';
  const sectionDesCollectionsDeTokens = section(titreDesCollectionsDeTokens, aideDesCollectionsDeTokens, sansCollectionDeVariables, listeDesCollectionsDeTokens);
  sectionDesCollectionsDeTokens.id = 'collections-des-tokens';
  sectionDesCollectionsDeTokens.hidden = true;
  let lignesDeTokens: LigneDeCollection[] = [];
  let collectionsAMontrer = false;

  /** Une collection de même nom dans le fichier et dans la library compte pour une seule : le choix rangé porte des noms. */
  function rangerLesCollectionsCochees(nom: string, cochee: boolean): void {
    for (const ligne of lignesDeTokens) if (ligne.nom.textContent === nom) ligne.case.checked = cochee;
    const noms = new Set(lignesDeTokens.filter((ligne) => ligne.case.checked).map((ligne) => ligne.nom.textContent));
    versSandbox({ type: 'ranger-collections', noms: [...noms] });
  }

  function poserLesCollectionsDeTokens(collections: readonly CollectionConfiguree[] | undefined): void {
    sectionDesCollectionsDeTokens.hidden = collections === undefined;
    if (collections === undefined) return;
    sansCollectionDeVariables.hidden = collections.length > 0;
    listeDesCollectionsDeTokens.hidden = collections.length === 0;
    const id = (collection: CollectionConfiguree): string => `${collection.library ?? ''}|${collection.nom}`;
    const memes = collections.length === lignesDeTokens.length && collections.every((collection, rang) => id(collection) === lignesDeTokens[rang].id);
    if (!memes) {
      lignesDeTokens = collections.map((collection) => {
        const ligne = creerLigneDeCollection({ id: id(collection) }, () => rangerLesCollectionsCochees(collection.nom, ligne.case.checked));
        return ligne;
      });
      listeDesCollectionsDeTokens.replaceChildren(...lignesDeTokens.map((ligne) => ligne.ligne));
    }
    collections.forEach((collection, rang) => poserLaCollection(lignesDeTokens[rang], collection, collection.cochee, collection.library ?? TEXTES.collectionDeCeFichier));
  }

  function amenerLesCollectionsDeTokens(): void {
    if (!collectionsAMontrer || sectionDesCollectionsDeTokens.hidden) return;
    collectionsAMontrer = false;
    titreDesCollectionsDeTokens.focus({ preventScroll: true });
    titreDesCollectionsDeTokens.scrollIntoView({ block: 'start' });
  }

  function montrerLesCollectionsDesTokens(): void {
    onglets.selectionner('reglages');
    collectionsAMontrer = true;
    amenerLesCollectionsDeTokens();
  }

  const basculeNiveau = creerBascule<'AA' | 'AAA'>({
    etiquette: TEXTES.niveauDeContraste,
    choix: [{ valeur: 'AA', libelle: TEXTES.niveauAa }, { valeur: 'AAA', libelle: TEXTES.niveauAaa }],
    auClic: (niveau) => versSandbox({ type: 'ranger-niveau', niveau }),
  });
  const niveauAide = document.createElement('p');
  niveauAide.className = 'field-help';
  niveauAide.textContent = TEXTES.seuilAa;
  const niveauLine = document.createElement('div'); niveauLine.className = 'reglage-ligne';
  const niveauLabel = document.createElement('span'); niveauLabel.className = 'field-label'; niveauLabel.textContent = TEXTES.niveauDeContraste;
  niveauLine.append(niveauLabel, basculeNiveau.element);
  const niveauReglage = document.createElement('div'); niveauReglage.className = 'reglage'; niveauReglage.append(niveauLine, niveauAide);
  const niveauSection = section(creerIntertitre(TEXTES.accessibilite), niveauReglage);

  const boutonsEnLigne = (...boutons: HTMLElement[]): HTMLElement => {
    const ligne = document.createElement('div');
    ligne.append(...boutons);
    return ligne;
  };
  const preparationAide = document.createElement('p');
  preparationAide.className = 'field-help';
  preparationAide.textContent = TEXTES.preparationRecueAide;
  const collerPreparation = createButton({ label: TEXTES.collerUnePreparation, variant: 'secondary', compact: true, onClick: collerUnePreparation });
  const preparationSection = section(creerIntertitre(TEXTES.preparationRecue), preparationAide, boutonsEnLigne(collerPreparation));

  const panneauDesReglages = document.createElement('div');
  panneauDesReglages.className = 'page-stack';
  panneauDesReglages.append(
    section(creerIntertitre(TEXTES.architectureDuFichier), architecture.element, etatArchitecture),
    librarySection,
    sectionDesCollectionsDeTokens,
    niveauSection,
    preparationSection,
    section(creerIntertitre(TEXTES.collectionsAnalysees), sansCollection, liste, causes),
    section(creerIntertitre(TEXTES.reglesDeCeFichier), reglesBoutons),
  );
  const phraseDeLOnglet = document.createElement('p');
  phraseDeLOnglet.className = 'subtitle';
  const phrasesDesOnglets = { reglages: TEXTES.phraseReglages, historique: TEXTES.phraseHistorique };
  // Les deux onglets restent montés : l'onglet choisi se garde tant que le plugin reste ouvert.
  const onglets = createOnglets(TEXTES.etiquetteDesOngletsDeLaConfiguration, [
    { id: 'reglages', libelle: TEXTES.ongletReglages, panneau: panneauDesReglages },
    { id: 'historique', libelle: TEXTES.ongletHistorique, panneau: historique.element },
  ], (id) => {
    phraseDeLOnglet.textContent = phrasesDesOnglets[id];
  });
  coquille.configuration.replaceChildren(message, onglets.liste, phraseDeLOnglet, panneauDesReglages, historique.element);

  let derniereEcranConfiguration = false;
  coquille.surChangement?.(() => {
    const ouvert = coquille.etat().ecran === 'configuration';
    if (ouvert && !derniereEcranConfiguration) versSandbox({ type: 'lire-configuration' });
    derniereEcranConfiguration = ouvert;
  });

  let demandeStructure = 0;
  let demandeStructureEnCours: number | null = null;
  let lotDeVariables = false;
  const ligneCreation = document.createElement('div');
  ligneCreation.className = 'config-boutons config-ecartes';
  const texteCreation = document.createElement('p');
  texteCreation.className = 'config-renommage';
  const annulerCreation = createButton({ label: TEXTES.annulerLaCreation, variant: 'secondary', compact: true, onClick: () => {
    if (demandeStructureEnCours !== null) return;
    demandeStructure += 1; demandeStructureEnCours = demandeStructure; annulerCreation.disabled = true;
    versSandbox({ type: 'annuler-structure', demande: demandeStructure });
  } });
  annulerCreation.setAttribute('data-action', 'annuler-creation');
  ligneCreation.append(texteCreation, annulerCreation);
  const aideCreation = document.createElement('p');
  aideCreation.className = 'field-help'; aideCreation.textContent = TEXTES.creationPublieeAide;
  const resultatCreation = document.createElement('div');
  resultatCreation.setAttribute('role', 'status'); resultatCreation.hidden = true;
  const titreCreation = creerIntertitre(TEXTES.derniereCreationDeVariables);
  const sectionCreation = section(titreCreation, ligneCreation, aideCreation, resultatCreation);
  sectionCreation.hidden = true;

  function lireLeBilan(bilan: Bilan | null): void {
    poserLArchitecture(bilan?.architecture ?? null);
    poserLesCollections(bilan?.collections ?? []);
    poserLesCauses(bilan?.protections ?? []);
    dernierRenommage = bilan?.dernierRenommage ?? null;
    historique.poser(dernierRenommage, bilan?.dernierImport ?? null);
    synchroniserLesBoutons();
  }

  coquille.abonner((recu: MessageAAfficher, etat) => {
    switch (recu.type) {
      case 'bilan':
        if (recu.demande === architectureEnVol?.demande) architectureEnVol = null;
        if (recu.demande === choixEnVol?.demande) choixEnVol = null;
        if (recu.demande === demandeDAnnulation) demandeDAnnulation = null;
        if (recu.demande === demandeDAnnulationDImport) demandeDAnnulationDImport = null;
        if (demandes.delete(recu.demande)) dire();
        lireLeBilan(etat.bilan);
        break;
      case 'regles-exportees':
        if (recu.demande === demandeDExport) {
          demandeDExport = null;
          telecharger(TEXTES.nomDuFichierDeRegles, recu.texte, 'application/json');
        }
        break;
      case 'refus':
        if (recu.demande === architectureEnVol?.demande) {
          architectureEnVol = null;
          poserLArchitecture(etat.bilan?.architecture ?? null);
        }
        if (recu.demande === choixEnVol?.demande) {
          choixEnVol = null;
          poserLesCollections(etat.bilan?.collections ?? []);
        }
        if (recu.demande === demandeDAnnulationDImport) {
          demandeDAnnulationDImport = null;
          demandes.delete(recu.demande);
          synchroniserLesBoutons();
        }
        if (recu.demande === demandeDImport) {
          demandeDImport = null;
          demandes.delete(recu.demande);
          dire(TEXTES.importRefuse, ...recu.conflits.map(TEXTES.conflitDImport));
        }
        break;
      case 'application':
        if (recu.demande === demandeDAnnulation) {
          demandeDAnnulation = null;
          demandes.delete(recu.demande);
          const { statut, renommes, sautes, exclues = 0 } = recu.resultat;
          const annonce = annonceDUneAnnulation(recu.resultat);
          if (annonce?.type === 'annulation-non-verifiee') dire(...lignesDUneAnnulationNonVerifiee(annonce, 'configuration'));
          else if (exclues > 0) {
            dire(TEXTES.annulationDansUneCollectionExclue(renommes, exclues),
              ...(sautes > exclues ? [TEXTES.annulationAutresNomsNonRetablis(sautes - exclues)] : []));
          } else if (statut === 'refuse') dire(texteDUneAnnulationRefusee(recu.resultat.cause, TEXTES.annulationDuRenommageRefusee));
          else if (statut === 'partiel') dire(TEXTES.annulationDuRenommagePartielle(renommes, sautes));
          else historique.reussite(renommes);
          synchroniserLesBoutons();
        }
        break;
      case 'erreur':
        if (recu.demande === architectureEnVol?.demande) {
          architectureEnVol = null;
          poserLArchitecture(recu.architecture ?? etat.bilan?.architecture ?? null);
        }
        if (recu.demande === demandeDAnnulation) demandeDAnnulation = null;
        if (recu.demande === demandeDAnnulationDImport) demandeDAnnulationDImport = null;
        if (demandes.delete(recu.demande)) dire(TEXTES.erreur[recu.code]);
        // Le choix refusé n'est pas rangé : les cases reviennent au dernier bilan.
        if (recu.demande === choixEnVol?.demande) {
          choixEnVol = null;
          poserLesCollections(etat.bilan?.collections ?? []);
        }
        synchroniserLesBoutons();
        break;
    }
  });
  lireLeBilan(coquille.etat().bilan);

  /** Ce que l'annulation de structure a fait, une ligne par fait ; la limite des usages suit tout lot qui portait une création. */
  function lignesDeLAnnulation(message: Extract<MessageDeConfiguration, { type: 'structure-annulee' }>): string[] {
    if (message.refus === 'occupe') return [TEXTES.annulationStructureOccupee];
    if (message.refus === 'hors-ucm') return [TEXTES.annulationStructureHorsUcm];
    if (message.journal === 'absent') return [TEXTES.annulationStructureJournalAbsent];
    if (message.journal === 'illisible') return [TEXTES.annulationStructureJournalIllisible];
    const lignes = message.sautees.map((ligne) => ligne.sorte === 'nom' ? TEXTES.nomDeVariableNonRetabli(ligne.variable) : TEXTES.annulationStructureSautee[ligne.motif](ligne.variable));
    if (lignes.length === 0) lignes.push(lotDeVariables ? TEXTES.lotDeVariablesAnnule(message.defaites) : TEXTES.annulationStructureFaite(message.defaites));
    if (message.limiteDesUsages) lignes.push(TEXTES.annulationStructureUsagesExternes);
    return lignes;
  }

  function recevoirConfiguration(message: MessageDeConfiguration): void {
    if (message.type === 'configuration') {
      librarySelect.replaceChildren(...message.candidates.map((candidate) => {
        const option = document.createElement('option'); option.value = candidate.cle; option.textContent = candidate.nom; return option;
      }));
      librarySelect.value = message.library?.cle ?? '';
      libraryAide.textContent = message.library ? TEXTES.libraryChoisieParceQue(message.library.liaisons) : '';
      libraryAide.hidden = !message.library;
      poserLesCollectionsDeTokens(message.collections);
      basculeNiveau.poser(message.niveau);
      amenerLesCollectionsDeTokens();
      return;
    }
    if (message.demande !== demandeStructureEnCours) return;
    demandeStructureEnCours = null; resultatCreation.hidden = false;
    const retiree = message.refus === null && message.journal === 'lu' && message.restantes === 0;
    annulerCreation.disabled = retiree;
    aideCreation.hidden = retiree || lotDeVariables;
    const lignes = lignesDeLAnnulation(message);
    const refusee = message.refus !== null || message.journal !== 'lu' || message.sautees.length > 0;
    resultatCreation.replaceChildren(...lignes.map((ligne) => {
      const detail = document.createElement('p');
      detail.className = refusee ? 'historique-avertissement' : 'field-help';
      detail.textContent = ligne;
      return detail;
    }));
  }

  function noterLaCreation(nombre: number, composant: string, journal: boolean): void {
    lotDeVariables = false;
    titreCreation.textContent = TEXTES.derniereCreationDeVariables;
    annulerCreation.textContent = TEXTES.annulerLaCreation;
    const maintenant = new Date();
    montrerLeLot(TEXTES.creationDeVariablesHistorique(nombre, composant, TEXTES.quandLeLot(maintenant.toISOString(), maintenant)), journal);
  }

  function montrerLeLot(texte: string, journal: boolean): void {
    texteCreation.textContent = texte;
    annulerCreation.disabled = !journal;
    aideCreation.hidden = !journal || lotDeVariables;
    resultatCreation.hidden = true;
    sectionCreation.hidden = false;
    historique.poserCreation(sectionCreation);
  }

  function noterLeLotDeVariables(nombre: number): void {
    lotDeVariables = true;
    titreCreation.textContent = TEXTES.dernierLotDeVariables;
    annulerCreation.textContent = TEXTES.annulerLeLotDeVariables;
    const maintenant = new Date();
    montrerLeLot(TEXTES.lotDeVariablesHistorique(nombre, TEXTES.quandLeLot(maintenant.toISOString(), maintenant)), true);
  }

  return { recevoirConfiguration, noterLaCreation, noterLeLotDeVariables, montrerLesCollectionsDesTokens };
}
