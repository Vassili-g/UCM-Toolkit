/**
 * La Configuration porte les réglages du fichier, les choix de tokens par composant hors UCM et l'Historique.
 * Elle se met à jour à chaque bilan, qu'elle soit ouverte ou non.
 */
import { creerBascule } from 'ucm-plugin-socle/src/ui/Bascule';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { createOnglets } from 'ucm-plugin-socle/src/ui/Onglets';
import { createInterrupteur } from 'ucm-plugin-socle/src/ui/Interrupteur';
import { creerRangee } from 'ucm-plugin-socle/src/ui/CarteCochable';
import { LIMITE_D_IMPORT, type Bilan, type CollectionVue, type ProtectionVue } from '../../messages/nomenclature';
import { avecLePremierMotDeLaValeur, collectionDeLUnite, motsDeLaValeur, type ChampDeFonction, type CouleurDeLaPiece, type MotDeValeur, type PiecePlacee } from '@ucm-kit/core/controles';
import type { CollectionConfiguree, MessageDeConfiguration } from '../../messages/configuration';
import type { Coquille } from './coquille';
import type { MessageAAfficher } from './frontiere';
import { telecharger } from './telechargement';
import { ouvrirUneFeuilleDeConfirmation } from './aAppliquer';
import { creerHistorique } from './historique';
import { creerDepliage, creerIntertitre, creerSection as section, monterLibrary } from './library';
import { annonceDUneAnnulation, lignesDUneAnnulationNonVerifiee, texteDUneAnnulationRefusee } from './annonce';
import { lignesDeProtection } from './protection';
import { TEXTES } from '../textes/nomenclature';
import { versSandbox } from '../pont';

export interface ConfigurationMontee {
  recevoirConfiguration(message: MessageDeConfiguration): void;
  noterLaCreation(nombre: number, composant: string, journal: boolean): void;
  noterLeLotDeVariables(nombre: number): void;
  /** Passe à l'onglet Composants et amène la section des tokens dans la vue dès sa réception. */
  montrerLesCollectionsDesTokens(): void;
  /** Passe à l'onglet Library dès que la Configuration est lue. */
  montrerLaPageLibrary(): void;
}

interface LigneDeCollection {
  readonly id: string;
  readonly ligne: HTMLLabelElement;
  readonly case: HTMLInputElement;
  readonly nom: HTMLElement;
  readonly detail: HTMLElement;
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

  const titreDesCollectionsDeTokens = creerIntertitre('');
  titreDesCollectionsDeTokens.tabIndex = -1;
  const aideDesCollectionsDeTokens = document.createElement('p');
  aideDesCollectionsDeTokens.className = 'field-help';
  const sansCollectionDeVariables = document.createElement('p');
  sansCollectionDeVariables.className = 'subtitle';
  sansCollectionDeVariables.textContent = TEXTES.sansCollectionDeVariables;
  const listeDesCollectionsDeTokens = document.createElement('div');
  listeDesCollectionsDeTokens.className = 'config-liste';
  const sectionDesCollectionsDeTokens = section(titreDesCollectionsDeTokens, aideDesCollectionsDeTokens, sansCollectionDeVariables, listeDesCollectionsDeTokens);
  sectionDesCollectionsDeTokens.id = 'collections-des-tokens';
  sectionDesCollectionsDeTokens.hidden = true;
  const panneauDesComposants = document.createElement('div');
  panneauDesComposants.className = 'page-stack';
  const sansComposant = document.createElement('p');
  sansComposant.textContent = TEXTES.analyserPourChoisirLesTokens;
  const listeDesAutres = document.createElement('div');
  listeDesAutres.className = 'config-liste';
  const aideDesAutres = document.createElement('p');
  aideDesAutres.className = 'field-help';
  aideDesAutres.textContent = TEXTES.autresComposantsAide;
  const aideDuFichier = document.createElement('p');
  aideDuFichier.className = 'field-help';
  const sectionDesAutres = section(creerIntertitre(TEXTES.autresComposants), aideDesAutres, listeDesAutres, aideDuFichier);
  const titreDesVariantes = creerIntertitre('');
  const aideDesVariantes = document.createElement('p');
  aideDesVariantes.className = 'field-help';
  aideDesVariantes.textContent = TEXTES.variantesDuComposantAide;
  const listeDesVariantes = document.createElement('div');
  listeDesVariantes.className = 'config-liste';
  const sectionDesVariantes = section(titreDesVariantes, aideDesVariantes, listeDesVariantes);
  sectionDesVariantes.hidden = true;
  // Fonction du composant (5.15) : une bascule et quatre listes, chacune partie de « À choisir ».
  const titreDeLaFonction = creerIntertitre('');
  const aideDeLaFonction = document.createElement('p');
  aideDeLaFonction.className = 'field-help';
  let composantDeLaFonction: { readonly cle: string; readonly nom: string } | null = null;
  const demanderLaFonction = (champ: ChampDeFonction, reponse?: boolean | string | null): void => {
    if (composantDeLaFonction) versSandbox({ type: 'ranger-fonction', composant: composantDeLaFonction.cle, nom: composantDeLaFonction.nom, champ, ...(reponse === undefined ? {} : { reponse }) });
  };
  const basculeDuClic = creerBascule<'oui' | 'non' | 'aucune'>({
    etiquette: TEXTES.fonctionClic,
    choix: [{ valeur: 'oui', libelle: TEXTES.fonctionOui }, { valeur: 'non', libelle: TEXTES.fonctionNon }],
    auClic: (reponse) => { basculeDuClic.poser(reponse); demanderLaFonction('interactif', reponse === 'oui'); },
  });
  const ligneDuClic = document.createElement('div'); ligneDuClic.className = 'config-ligne config-bascule';
  const libelleDuClic = document.createElement('span'); libelleDuClic.textContent = TEXTES.fonctionClic;
  ligneDuClic.append(libelleDuClic, basculeDuClic.element);
  const AUCUNE = '\u0000';
  const listeDeFonction = (champ: ChampDeFonction, libelle: string) => {
    const liste = document.createElement('select'); liste.className = 'input'; liste.setAttribute('aria-label', libelle);
    liste.addEventListener('change', () => demanderLaFonction(champ, liste.value === '' ? undefined : liste.value === AUCUNE ? null : liste.value));
    const ligne = document.createElement('div'); ligne.className = 'config-ligne config-valeur';
    const texte = document.createElement('span'); texte.textContent = libelle;
    ligne.append(texte, liste);
    return { liste, ligne };
  };
  const listesDeFonction = {
    proprieteDesEtats: listeDeFonction('proprieteDesEtats', TEXTES.fonctionProprieteDesEtats),
    valeurDuFocus: listeDeFonction('valeurDuFocus', TEXTES.fonctionValeurDuFocus),
    valeurDesactivee: listeDeFonction('valeurDesactivee', TEXTES.fonctionValeurDesactivee),
    anneauDuFocus: listeDeFonction('anneauDuFocus', TEXTES.fonctionAnneauDuFocus),
  };
  const listeDesChoixDeFonction = document.createElement('div');
  listeDesChoixDeFonction.className = 'config-liste';
  listeDesChoixDeFonction.append(ligneDuClic, ...Object.values(listesDeFonction).map(({ ligne }) => ligne));
  // Les icônes et composants placés (5.15-F2) : une ligne par icône ou pièce, sans réponse au départ.
  const intertitreDesPlacees = document.createElement('p');
  intertitreDesPlacees.className = 'field-help';
  const listeDesPlacees = document.createElement('div');
  listeDesPlacees.className = 'config-liste';
  const sectionDeLaFonction = section(titreDeLaFonction, aideDeLaFonction, listeDesChoixDeFonction, intertitreDesPlacees, listeDesPlacees);
  sectionDeLaFonction.hidden = true;
  panneauDesComposants.append(sansComposant, sectionDesCollectionsDeTokens, sectionDesVariantes, sectionDeLaFonction, sectionDesAutres);
  let configurationDesTokens: Extract<MessageDeConfiguration, { type: 'configuration' }> | null = null;
  let choixDesTokens = new Set<string>();
  let rangDuChoix = 0;
  /** Le dernier choix de tokens envoyé, sans sa réponse : une réponse antérieure décocherait ce que le designer vient de cocher. */
  let choixEnAttente: { readonly composant: string; readonly rang: number } | null = null;
  let identiteDeLArbre = '';
  let lignesDeTokens: { collection: CollectionConfiguree; ligne: LigneDeCollection; groupes: { nom: string; ligne: LigneDeCollection }[]; bloc: HTMLElement }[] = [];
  let collectionsAMontrer = false;
  let motsChoisis: Record<string, Record<string, MotDeValeur>> = {};
  let listesDeMots: { propriete: string; valeur: string; mots: readonly string[]; liste: HTMLSelectElement }[] = [];

  function poserLesOptionsDeMots(): void {
    for (const { propriete, valeur, mots, liste } of listesDeMots) {
      const reponse = motsChoisis[propriete]?.[valeur];
      const pris = new Set(Object.entries(motsChoisis).flatMap(([p, valeurs]) => Object.entries(valeurs).flatMap(([v, m]) => p === propriete && v === valeur ? [] : motsDeLaValeur(m))));
      liste.replaceChildren(...['', ...mots.filter((m) => !pris.has(m)), '/'].map((m) => {
        const option = document.createElement('option');
        option.value = m;
        option.textContent = m === '' ? TEXTES.motAChoisir : m === '/' ? TEXTES.aucunTokenDeVariant : m;
        return option;
      }));
      liste.value = reponse === null ? '/' : motsDeLaValeur(reponse)[0] ?? '';
    }
  }

  function motsRetenusDe(composant: Extract<MessageDeConfiguration, { type: 'configuration' }>['composant']) {
    return Object.entries(composant?.mots ?? {}).flatMap(([propriete, valeurs]) => Object.entries(valeurs).flatMap(([valeur, reponse]) => reponse === null ? [] : [{ propriete, valeur, mot: motsDeLaValeur(reponse).join(', ') }]));
  }

  function poserLesVariantes(message: Extract<MessageDeConfiguration, { type: 'configuration' }>): void {
    const { composant, variantes } = message;
    const libre = message.collections !== undefined;
    const mots = motsRetenusDe(composant);
    sectionDesVariantes.hidden = !composant || !(libre ? variantes?.length || composant.decoratifs?.length : mots.length || composant.decoratifs?.length);
    aideDesVariantes.textContent = libre ? TEXTES.variantesDuComposantAide : TEXTES.variantesDuComposantAideUcm;
    titreDesVariantes.textContent = composant ? TEXTES.variantesDuComposant(composant.nom) : '';
    motsChoisis = Object.fromEntries(Object.entries(composant?.mots ?? {}).map(([nom, valeurs]) => [nom, { ...valeurs }]));
    listesDeMots = [];
    listeDesVariantes.replaceChildren();
    if (!composant) return;
    for (const propriete of libre ? variantes ?? [] : []) {
      const label = document.createElement('p'); label.className = 'field-label'; label.textContent = propriete.nom;
      listeDesVariantes.append(label);
      for (const valeur of propriete.valeurs) {
        const ligne = document.createElement('div'); ligne.className = 'config-ligne config-valeur';
        const nom = document.createElement('code'); nom.className = 'config-nom'; nom.textContent = valeur.nom;
        ligne.append(nom);
        if (valeur.memeNom) {
          const detail = document.createElement('span'); detail.className = 'config-detail'; detail.textContent = TEXTES.memeNomDeVariant;
          ligne.append(detail);
        } else {
          const liste = document.createElement('select'); liste.className = 'input'; liste.setAttribute('aria-label', TEXTES.motDesTokens(valeur.nom));
          listesDeMots.push({ propriete: propriete.nom, valeur: valeur.nom, mots: valeur.mots, liste });
          liste.addEventListener('change', () => {
            const mot = liste.value === '/' ? null : liste.value;
            const valeurs = motsChoisis[propriete.nom] ??= {};
            if (mot === '') delete valeurs[valeur.nom]; else valeurs[valeur.nom] = mot === null ? null : avecLePremierMotDeLaValeur(valeurs[valeur.nom], mot);
            poserLesOptionsDeMots();
            versSandbox({ type: 'ranger-mot', composant: composant.cle, nom: composant.nom, propriete: propriete.nom, valeur: valeur.nom, mot });
          });
          ligne.append(liste);
        }
        listeDesVariantes.append(ligne);
      }
    }
    if (!libre) for (const { propriete, valeur, mot } of mots) {
      const detail = document.createElement('span'); detail.className = 'config-detail'; detail.textContent = TEXTES.motEtSaValeur(propriete, valeur);
      ajouterUnMotRetenu(mot, () => versSandbox({ type: 'ranger-mot', composant: composant.cle, nom: composant.nom, propriete, valeur, mot: '' }), detail);
    }
    if (composant.decoratifs?.length) {
      const titre = document.createElement('p'); titre.className = 'field-label'; titre.textContent = TEXTES.motsDeDescription;
      const aide = document.createElement('p'); aide.className = 'field-help'; aide.textContent = TEXTES.motsDeDescriptionAide;
      listeDesVariantes.append(titre, aide);
      for (const mot of composant.decoratifs) ajouterUnMotRetenu(mot, () => versSandbox({ type: 'retirer-mot-decoratif', composant: composant.cle, nom: composant.nom, mot }));
    }
    poserLesOptionsDeMots();
  }

  /** « À choisir », les noms proposés, puis « Aucune » ; la liste reste inactive tant que son parent n'a pas de réponse. */
  function poserUneListeDeFonction({ liste }: { liste: HTMLSelectElement }, noms: readonly string[], reponse: string | null | undefined, aucune: string, active: boolean): void {
    liste.replaceChildren(...[['', TEXTES.motAChoisir], ...noms.map((nom) => [nom, nom]), [AUCUNE, aucune]].map(([valeur, texte]) => {
      const option = document.createElement('option'); option.value = valeur; option.textContent = texte;
      return option;
    }));
    liste.value = reponse === null ? AUCUNE : reponse !== undefined && noms.includes(reponse) ? reponse : '';
    liste.disabled = !active;
  }

  /** Une ligne par icône (nom du layer) et par pièce (composant placé) : son nom, son détail et la bascule « Couleur de {composant} » ou « Sa couleur ». */
  function poserLesPlacees(composant: { readonly cle: string; readonly nom: string }, placees: readonly PiecePlacee[], reponses: Readonly<Record<string, CouleurDeLaPiece>>): void {
    intertitreDesPlacees.textContent = placees.length === 0 ? '' : TEXTES.fonctionPlacees(composant.nom);
    intertitreDesPlacees.hidden = listeDesPlacees.hidden = placees.length === 0;
    listeDesPlacees.replaceChildren(...placees.map((placee) => {
      const ligne = document.createElement('div'); ligne.className = 'config-ligne config-paire';
      const nom = document.createElement('code'); nom.className = 'config-nom'; nom.textContent = placee.cle;
      const detail = document.createElement('span'); detail.className = 'config-detail';
      detail.textContent = placee.sorte === 'icone' ? TEXTES.placeeInstanceDe(placee.composants)
        : (placee.distante ? TEXTES.placeeComposantDeLibrary : TEXTES.placeeComposantDuFichier)(placee.variantes, composant.nom);
      const phrase = document.createElement('span'); phrase.className = 'config-phrase';
      phrase.append(nom, detail);
      const bascule = creerBascule<CouleurDeLaPiece | 'aucune'>({
        etiquette: placee.cle,
        choix: [{ valeur: 'composant', libelle: TEXTES.placeeCouleurDuComposant(composant.nom) }, { valeur: 'sienne', libelle: TEXTES.placeeSaCouleur }],
        actif: reponses[placee.cle] ?? 'aucune',
        auClic: (reponse) => { bascule.poser(reponse); if (reponse !== 'aucune') versSandbox({ type: 'ranger-couleur-de-piece', composant: composant.cle, nom: composant.nom, piece: placee.cle, reponse }); },
      });
      ligne.append(phrase, bascule.element);
      return ligne;
    }));
  }

  function poserLaFonction(message: Extract<MessageDeConfiguration, { type: 'configuration' }>): void {
    const { composant, fonction: proposee } = message;
    const visible = message.collections !== undefined && !!composant && !!proposee;
    sectionDeLaFonction.hidden = !visible;
    composantDeLaFonction = visible ? composant! : null;
    if (!visible) { intertitreDesPlacees.textContent = ''; listeDesPlacees.replaceChildren(); return; }
    const reponses = composant!.fonction ?? {};
    titreDeLaFonction.textContent = TEXTES.fonctionDuComposant(composant!.nom);
    aideDeLaFonction.textContent = TEXTES.fonctionDuComposantAide(composant!.nom);
    basculeDuClic.poser(reponses.interactif === undefined ? 'aucune' : reponses.interactif ? 'oui' : 'non');
    const propriete = typeof reponses.proprieteDesEtats === 'string' ? reponses.proprieteDesEtats : null;
    const valeurs = proposee!.proprietes.find(({ nom }) => nom === propriete)?.valeurs ?? [];
    poserUneListeDeFonction(listesDeFonction.proprieteDesEtats, proposee!.proprietes.map(({ nom }) => nom), reponses.proprieteDesEtats, TEXTES.fonctionAucune, true);
    poserUneListeDeFonction(listesDeFonction.valeurDuFocus, valeurs, reponses.valeurDuFocus, TEXTES.fonctionAucune, propriete !== null);
    poserUneListeDeFonction(listesDeFonction.valeurDesactivee, valeurs, reponses.valeurDesactivee, TEXTES.fonctionAucune, propriete !== null);
    poserUneListeDeFonction(listesDeFonction.anneauDuFocus, proposee!.calques, reponses.anneauDuFocus, TEXTES.fonctionAucunAnneau, typeof reponses.valeurDuFocus === 'string');
    poserLesPlacees(composant!, proposee!.placees ?? [], reponses.couleursDesPieces ?? {});
  }

  function ajouterUnMotRetenu(mot: string, retirer: () => void, detail?: HTMLElement): void {
    const ligne = document.createElement('div'); ligne.className = 'config-ligne';
    const nom = document.createElement('code'); nom.className = 'config-nom'; nom.textContent = mot;
    const bouton = createButton({ label: TEXTES.retirerCeChoix, variant: 'texte', compact: true, onClick: retirer });
    bouton.setAttribute('aria-label', TEXTES.retirerLeMot(mot));
    ligne.append(nom);
    if (detail) ligne.append(detail);
    ligne.append(bouton);
    listeDesVariantes.append(ligne);
  }

  /** Les unités cochées de cette collection : elle-même ou un de ses groupes, jamais une collection dont le nom commence comme le sien. */
  function unitesDe(collection: CollectionConfiguree): string[] {
    const noms = (configurationDesTokens?.collections ?? []).map(({ nom }) => nom);
    return [...choixDesTokens].filter((unite) => collectionDeLUnite(unite, noms) === collection.nom);
  }

  function rangerLesCollectionsCochees(collection: CollectionConfiguree, groupe: string | null, cochee: boolean): void {
    const composant = configurationDesTokens?.composant;
    if (!composant) return;
    if (groupe === null) {
      for (const unite of unitesDe(collection)) choixDesTokens.delete(unite);
      if (cochee) choixDesTokens.add(collection.nom);
    } else {
      if (choixDesTokens.delete(collection.nom)) {
        for (const autre of collection.groupes ?? []) choixDesTokens.add(`${collection.nom}/${autre.nom}`);
      }
      const unite = `${collection.nom}/${groupe}`;
      if (cochee) choixDesTokens.add(unite); else choixDesTokens.delete(unite);
    }
    poserLesCasesDeTokens();
    rangDuChoix += 1;
    choixEnAttente = { composant: composant.cle, rang: rangDuChoix };
    versSandbox({ type: 'ranger-collections', composant: composant.cle, nom: composant.nom, noms: [...choixDesTokens].sort(), rang: rangDuChoix });
  }

  function poserLesCasesDeTokens(): void {
    for (const { collection, ligne, groupes } of lignesDeTokens) {
      const entiere = choixDesTokens.has(collection.nom);
      ligne.case.checked = entiere;
      ligne.case.indeterminate = !entiere && unitesDe(collection).length > 0;
      for (const groupe of groupes) groupe.ligne.case.checked = entiere || choixDesTokens.has(`${collection.nom}/${groupe.nom}`);
    }
  }

  /** Les groupes qu'une unité peut désigner : « Brand/Dark » désigne la collection de ce nom quand elle existe, donc jamais le groupe « Dark » de « Brand ». */
  function sansLesGroupesHomonymes(collections: readonly CollectionConfiguree[]): CollectionConfiguree[] {
    const noms = collections.map(({ nom }) => nom);
    return collections.map((collection) => (collection.groupes
      ? { ...collection, groupes: collection.groupes.filter((groupe) => collectionDeLUnite(`${collection.nom}/${groupe.nom}`, noms) === collection.nom) } : collection));
  }

  function poserLesCollectionsDeTokens(message: Extract<MessageDeConfiguration, { type: 'configuration' }>): void {
    const { composant } = message;
    const collections = message.collections && sansLesGroupesHomonymes(message.collections);
    configurationDesTokens = message;
    const motsRetenus = !!composant && (!!composant.decoratifs?.length || motsRetenusDe(composant).length > 0);
    onglets.definirDisponible('composants', collections !== undefined || motsRetenus);
    ongletComposants.hidden = collections === undefined && !motsRetenus;
    onglets.definirDisponible('library', collections !== undefined);
    ongletLibrary.hidden = collections === undefined;
    if (collections !== undefined && libraryAMontrer) montrerLaPageLibrary();
    else if (collections !== undefined && onglets.actif() === 'library') versSandbox({ type: 'lire-regles-d-alias' });
    sansComposant.hidden = collections === undefined || composant != null;
    titreDesCollectionsDeTokens.textContent = composant ? TEXTES.tokensDuComposant(composant.nom) : '';
    aideDesCollectionsDeTokens.textContent = composant ? TEXTES.tokensDuComposantAide(composant.nom) : '';
    sectionDesCollectionsDeTokens.hidden = collections === undefined;
    if (collections === undefined || !composant) {
      sectionDesCollectionsDeTokens.hidden = true;
      listeDesCollectionsDeTokens.replaceChildren();
      lignesDeTokens = [];
      identiteDeLArbre = '';
    }
    poserLesAutresComposants(message);
    poserLesVariantes(message);
    poserLaFonction(message);
    if (collections === undefined || !composant) return;
    if (choixEnAttente?.composant !== composant.cle || message.rang === choixEnAttente.rang) {
      choixEnAttente = null;
      choixDesTokens = new Set(composant.unites);
    }
    sansCollectionDeVariables.hidden = collections.length > 0;
    listeDesCollectionsDeTokens.hidden = collections.length === 0;
    const identite = JSON.stringify([composant.cle, collections.map(({ nom, library, groupes }) => ({ nom, library, groupes }))]);
    if (identite !== identiteDeLArbre) {
      identiteDeLArbre = identite;
      lignesDeTokens = collections.map((collection) => {
        const ligne = creerLigneDeCollection({ id: collection.nom }, () => rangerLesCollectionsCochees(collection, null, ligne.case.checked));
        ligne.ligne.classList.add('config-collection');
        const contenu = document.createElement('div');
        const ouverte = unitesDe(collection).length > 0;
        const depliage = creerDepliage(collection.nom, ouverte, contenu);
        ligne.ligne.insertBefore(depliage, ligne.case);
        poserLaCollection(ligne, collection, false, collection.library ?? TEXTES.collectionDeCeFichier);
        const groupes = (collection.groupes ?? []).map((groupe) => {
          const enfant = creerLigneDeCollection({ id: `${collection.nom}/${groupe.nom}` }, () => rangerLesCollectionsCochees(collection, groupe.nom, enfant.case.checked));
          enfant.ligne.classList.add('config-groupe');
          poserLaCollection(enfant, groupe, false, TEXTES.variablesEtProtegees(groupe.nombre, 0));
          return { nom: groupe.nom, ligne: enfant };
        });
        contenu.append(...groupes.map(({ ligne: enfant }) => enfant.ligne));
        const bloc = document.createElement('div');
        bloc.append(ligne.ligne, contenu);
        return { collection, ligne, groupes, bloc };
      });
      listeDesCollectionsDeTokens.replaceChildren(...lignesDeTokens.map((ligne) => ligne.bloc));
    }
    poserLesCasesDeTokens();
  }

  function poserLesAutresComposants(message: Extract<MessageDeConfiguration, { type: 'configuration' }>): void {
    const autres = (message.composants ?? []).filter(({ cle }) => cle !== message.composant?.cle);
    const fichier = message.choixDuFichier ?? [];
    sectionDesAutres.hidden = message.collections === undefined || (autres.length === 0 && fichier.length === 0);
    listeDesAutres.hidden = autres.length === 0;
    aideDuFichier.hidden = fichier.length === 0;
    aideDuFichier.textContent = fichier.length > 0 ? TEXTES.choixDuFichier(fichier) : '';
    listeDesAutres.replaceChildren(...autres.map((composant) => {
      const contenu = document.createElement('div');
      contenu.className = 'config-choix';
      const unites = composant.unites.map((unite) => {
        const nom = document.createElement('code'); nom.textContent = unite; return nom;
      });
      const retirer = createButton({ label: TEXTES.retirerCeChoix, variant: 'texte', compact: true, onClick: () => versSandbox({ type: 'retirer-choix-composant', composant: composant.cle }) });
      contenu.append(...unites, retirer);
      const ligne = document.createElement('div');
      ligne.className = 'config-ligne';
      const nom = document.createElement('code'); nom.className = 'config-nom'; nom.textContent = composant.nom;
      const nombreDeMots = Object.values(composant.mots ?? {}).reduce((somme, valeurs) => somme + Object.keys(valeurs).length, 0);
      const detail = document.createElement('span'); detail.className = 'config-detail'; detail.textContent = [composant.unites.join(', '), ...(nombreDeMots ? [TEXTES.motsChoisis(nombreDeMots)] : [])].filter(Boolean).join(' · ');
      ligne.append(creerDepliage(composant.nom, false, contenu), nom, detail);
      const bloc = document.createElement('div'); bloc.append(ligne, contenu); return bloc;
    }));
  }

  const library = monterLibrary();
  /** L'onglet affiché : la phrase de la page Library change avec ses données. */
  let ongletAffiche = '';

  function amenerLesCollectionsDeTokens(): void {
    if (!collectionsAMontrer || sectionDesCollectionsDeTokens.hidden) return;
    onglets.selectionner('composants');
    collectionsAMontrer = false;
    titreDesCollectionsDeTokens.focus({ preventScroll: true });
    titreDesCollectionsDeTokens.scrollIntoView({ block: 'start' });
  }

  let libraryAMontrer = false;
  function montrerLaPageLibrary(): void {
    if (ongletLibrary.hidden) { libraryAMontrer = true; return; }
    libraryAMontrer = false;
    onglets.selectionner('library');
  }

  function montrerLesCollectionsDesTokens(): void {
    onglets.selectionner('composants');
    collectionsAMontrer = true;
    amenerLesCollectionsDeTokens();
  }

  // La case du fichier libre (5.15-F3) : la rangée cochable du socle, comme la case « Noms publiés » de Règles.
  const reglesDUsage = creerRangee({ libelle: TEXTES.demanderLesReglesDUsage, coche: false, auChangement: (coche) => versSandbox({ type: 'ranger-regles-d-usage', coche }) });
  const reglesDUsageAide = document.createElement('p');
  reglesDUsageAide.className = 'field-help';
  reglesDUsageAide.textContent = TEXTES.aideDesReglesDUsage;
  const reglesDUsageSection = section(reglesDUsage.element, reglesDUsageAide);
  reglesDUsageSection.hidden = true;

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
    niveauSection,
    reglesDUsageSection,
    preparationSection,
    section(creerIntertitre(TEXTES.collectionsAnalysees), sansCollection, liste, causes),
    section(creerIntertitre(TEXTES.reglesDeCeFichier), reglesBoutons),
  );
  const phraseDeLOnglet = document.createElement('p');
  phraseDeLOnglet.className = 'subtitle';
  const phrasesDesOnglets = { reglages: TEXTES.phraseReglages, composants: '', historique: TEXTES.phraseHistorique };
  function poserLaPhrase(): void {
    if (ongletAffiche === '') return;
    phraseDeLOnglet.textContent = ongletAffiche === 'library' ? library.phrase() : phrasesDesOnglets[ongletAffiche as keyof typeof phrasesDesOnglets];
    phraseDeLOnglet.hidden = phraseDeLOnglet.textContent === '';
  }
  // Les deux onglets restent montés : l'onglet choisi se garde tant que le plugin reste ouvert.
  const onglets = createOnglets(TEXTES.etiquetteDesOngletsDeLaConfiguration, [
    { id: 'reglages', libelle: TEXTES.ongletReglages, panneau: panneauDesReglages },
    { id: 'composants', libelle: TEXTES.ongletComposants, panneau: panneauDesComposants },
    { id: 'library', libelle: TEXTES.ongletLibrary, panneau: library.panneau },
    { id: 'historique', libelle: TEXTES.ongletHistorique, panneau: historique.element },
  ], (id) => {
    if (id === 'library') versSandbox({ type: 'lire-regles-d-alias' });
    ongletAffiche = id;
    poserLaPhrase();
  });
  onglets.definirDisponible('composants', false);
  onglets.definirDisponible('library', false);
  const ongletComposants = onglets.liste.children[1] as HTMLElement;
  ongletComposants.hidden = true;
  const ongletLibrary = onglets.liste.children[2] as HTMLElement;
  ongletLibrary.hidden = true;
  coquille.configuration.replaceChildren(message, onglets.liste, phraseDeLOnglet, panneauDesReglages, panneauDesComposants, library.panneau, historique.element);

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
      poserLesCollectionsDeTokens(message);
      reglesDUsageSection.hidden = message.collections === undefined;
      reglesDUsage.poser(message.reglesDUsage === true);
      basculeNiveau.poser(message.niveau);
      amenerLesCollectionsDeTokens();
      return;
    }
    if (message.type === 'regles-d-alias') { library.recevoir(message); poserLaPhrase(); return; }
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

  return { recevoirConfiguration, noterLaCreation, noterLeLotDeVariables, montrerLesCollectionsDesTokens, montrerLaPageLibrary };
}
