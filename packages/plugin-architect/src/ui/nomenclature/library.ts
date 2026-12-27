/**
 * La page Library de la Configuration (P58 8.9) : ce qu'Architect vérifie en plus dans le mode Tokens. Elle affiche le dernier message du
 * sandbox et range chaque réponse du designer ; son ouverture n'envoie rien. Une section sans rien à régler reste cachée.
 * Elle porte aussi les trois éléments que la page Composants reprend : l'intertitre, la section et le chevron de dépliage.
 */
import { creerBascule } from 'ucm-plugin-socle/src/ui/Bascule';
import { creerChevron } from 'ucm-plugin-socle/src/ui/Chevron';
import { choisirUnDossier, enListe, modesDesDossiersProposes, type AssociationDeMode, type ChampDeJeu, type ChoixDeLaPaire, type ChoixDePaire, type ChoixDesJeux, type CompteDeChamp, type DossierDeComposants, type DossierDeComposantsPropose, type JeuPropose, type RegleDAlias, type RegleProposee } from '@ucm-kit/core/controles';
import type { DossierAVoir, DossiersDesNuances, ExempleDeStyles, MessageDeConfiguration, PaireAVoir, VerificationDAlias } from '../../messages/configuration';
import { TEXTES_ALIAS } from '../textes/alias';
import { TEXTES } from '../textes/nomenclature';
import { TEXTES_STYLES_LIES } from '../textes/stylesLies';
import { versSandbox } from '../pont';

type MessageDeLibrary = Extract<MessageDeConfiguration, { type: 'regles-d-alias' }>;
type CollectionDeModes = NonNullable<MessageDeLibrary['collectionsDesModes']>[number];

export interface LibraryMontee {
  readonly panneau: HTMLElement;
  recevoir(message: MessageDeLibrary): void;
  /** La phrase en tête de l'onglet : la page sans aucune section le dit, sauf quand une lecture a échoué. */
  phrase(): string;
}

export function creerIntertitre(texte: string): HTMLElement {
  const titre = document.createElement('h2');
  titre.className = 'config-titre';
  titre.textContent = texte;
  return titre;
}

export function creerSection(...enfants: HTMLElement[]): HTMLElement {
  const bloc = document.createElement('div');
  bloc.className = 'config-section';
  bloc.append(...enfants);
  return bloc;
}

export function creerDepliage(nom: string, ouvert: boolean, contenu: HTMLElement, auChangement: (ouvert: boolean) => void = () => {}): HTMLButtonElement {
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'config-depliage';
  bouton.setAttribute('aria-label', nom);
  bouton.setAttribute('aria-expanded', String(ouvert));
  bouton.append(creerChevron());
  contenu.hidden = !ouvert;
  bouton.addEventListener('click', () => {
    contenu.hidden = !contenu.hidden;
    bouton.setAttribute('aria-expanded', String(!contenu.hidden));
    auChangement(!contenu.hidden);
  });
  return bouton;
}

function element<K extends keyof HTMLElementTagNameMap>(nom: K, texte = ''): HTMLElementTagNameMap[K] {
  const cree = document.createElement(nom);
  if (texte) cree.textContent = texte;
  return cree;
}

function nomEnCode(nom: string): HTMLElement {
  const code = element('code', nom);
  code.className = 'config-nom';
  return code;
}

function phraseDeLigne(texte = ''): HTMLSpanElement {
  const phrase = element('span', texte);
  phrase.className = 'config-phrase';
  return phrase;
}

function detailDeLigne(texte = ''): HTMLSpanElement {
  const detail = element('span', texte);
  detail.className = 'config-detail';
  return detail;
}

/** La ligne en retrait sous la case d'une règle ou d'une propriété. */
function ligneEnRetrait<K extends 'div' | 'label'>(nom: K): HTMLElementTagNameMap[K] {
  const ligne = element(nom);
  ligne.className = 'config-ligne config-groupe';
  return ligne;
}

function liste(): HTMLDivElement {
  const boite = element('div');
  boite.className = 'config-liste';
  return boite;
}

/** La phrase d'une ligne et, dessous, son détail. */
function phraseEtDetail(phrase: readonly (string | Node)[], detail: readonly (string | Node)[]): HTMLElement {
  const texte = element('span');
  texte.className = 'config-texte';
  const dessus = phraseDeLigne(); dessus.append(...phrase);
  const dessous = detailDeLigne(); dessous.append(...detail);
  texte.append(dessus, dessous);
  return texte;
}

function caseACocher(cochee: boolean, changer: (cochee: boolean) => void): HTMLInputElement {
  const coche = element('input');
  coche.type = 'checkbox';
  coche.checked = cochee;
  coche.addEventListener('change', () => changer(coche.checked));
  return coche;
}

function choixDeMode(options: readonly { valeur: string; libelle: string }[], choisie: string, changer: (valeur: string) => void): HTMLSelectElement {
  const select = element('select');
  select.className = 'input config-mode';
  select.replaceChildren(...options.map(({ valeur, libelle }) => { const option = element('option', libelle); option.value = valeur; return option; }));
  select.value = choisie;
  select.addEventListener('change', () => changer(select.value));
  return select;
}

/** « Dossier X pour le mode [Y] » : la ligne d'un dossier, pour les nuances d'une règle comme pour les tailles. */
function ligneDeDossier(dossier: string, modes: readonly { id: string; nom: string }[], mode: string, changer: (mode: string) => void): HTMLElement {
  const ligne = ligneEnRetrait('div');
  const phrase = phraseDeLigne();
  phrase.append(TEXTES_STYLES_LIES.dossier, nomEnCode(dossier), TEXTES_STYLES_LIES.pourLeMode,
    choixDeMode([...modes.map(({ id, nom }) => ({ valeur: id, libelle: nom })), { valeur: '', libelle: TEXTES_STYLES_LIES.aucunMode }], mode, changer));
  ligne.append(element('span'), phrase, detailDeLigne());
  return ligne;
}

/** « Dossier X pour le mode Y, Z sans mode » : le détail d'une ligne repliée. */
function detailDesModes(dossiers: readonly { dossier: string; mode: string | null }[]): (string | Node)[] {
  return [TEXTES_STYLES_LIES.dossier, ...dossiers.flatMap(({ dossier, mode }, rang) => [
    ...(rang === 0 ? [] : [', ']), nomEnCode(dossier), mode === null ? TEXTES_STYLES_LIES.sansMode : `${TEXTES_STYLES_LIES.pourLeMode}${mode}`,
  ])];
}

const memeRegle = (a: Pick<RegleDAlias, 'source' | 'cible' | 'type'>, b: Pick<RegleDAlias, 'source' | 'cible' | 'type'>): boolean => a.source === b.source && a.cible === b.cible && a.type === b.type;

/** Monte la page Library. */
export function monterLibrary(): LibraryMontee {
  const panneau = element('div');
  panneau.className = 'page-stack';
  const aide = (texte = ''): HTMLElement => {
    const paragraphe = element('p', texte);
    paragraphe.className = 'field-help';
    return paragraphe;
  };

  const listeDesAlias = liste();
  const sectionDesAlias = creerSection(creerIntertitre(TEXTES.aliasEntreCollections), aide(TEXTES.aliasEntreCollectionsAide), listeDesAlias);
  const listeDesPaires = liste();
  const sectionDesPaires = creerSection(creerIntertitre(TEXTES.comparerDeuxGroupes), aide(TEXTES.comparerDeuxGroupesAide), listeDesPaires);
  const aideDesStyles = aide();
  const listeDesModes = liste();
  const aideDesChamps = element('p');
  aideDesChamps.className = 'field-help config-sous-titre';
  const listeDesChamps = liste();
  const sectionDesStyles = creerSection(creerIntertitre(TEXTES.stylesParEcran), aideDesStyles, listeDesModes, aideDesChamps, listeDesChamps);
  const listeDesEspaces = liste();
  const sectionDesTextes = creerSection(creerIntertitre(TEXTES.textesDesVariables), listeDesEspaces);
  const listeDesComposants = liste();
  const sectionDesComposants = creerSection(creerIntertitre(TEXTES.dossiersDeComposants), aide(TEXTES.dossiersDeComposantsAide), listeDesComposants);
  const sections = [sectionDesAlias, sectionDesPaires, sectionDesComposants, sectionDesStyles, sectionDesTextes];
  for (const section of sections) section.hidden = true;
  panneau.append(...sections);

  // Ce que les messages ont livré : un message qui suit un rangement peut taire une liste, la page garde alors la précédente.
  let reglesProposees: readonly RegleProposee[] | null = null;
  let reglesCochees: readonly RegleDAlias[] = [];
  let verifications: readonly VerificationDAlias[] = [];
  let nuances: readonly DossiersDesNuances[] = [];
  let dossiersAVoir: readonly DossierAVoir[] = [];
  let paires: readonly PaireAVoir[] | null = null;
  let choixDePaires: readonly ChoixDePaire[] = [];
  let jeux: readonly JeuPropose[] | null = null;
  let champs: readonly CompteDeChamp[] = [];
  let exemple: ExempleDeStyles | null = null;
  let espaces: number | null = null;
  let choixDesJeux: ChoixDesJeux = { champs: [], espaces: false, exceptions: [] };
  let collectionsDesModes: readonly CollectionDeModes[] = [];
  let dossiersProposes: readonly DossierDeComposantsPropose[] | null = null;
  let dossiersCoches: readonly DossierDeComposants[] = [];
  let lectureEchouee = false;
  /** La collection des variables que le designer a prise dans la liste, tant qu'aucune association rangée ne la dit. */
  let collectionChoisie = '';
  /** Les lignes dépliées, gardées d'un message à l'autre. */
  const depliees = new Map<string, boolean>();

  function poserLesAlias(): void {
    const proposees = reglesProposees ?? [];
    sectionDesAlias.hidden = proposees.length === 0;
    const groupes = new Map<string, RegleProposee[]>();
    for (const regle of proposees) {
      const cle = JSON.stringify([regle.source, regle.type]);
      groupes.set(cle, [...(groupes.get(cle) ?? []), regle]);
    }
    listeDesAlias.replaceChildren(...[...groupes.values()].flatMap(lignesDeLaVerification));
  }

  const envoyerLesRegles = (): void => versSandbox({ type: 'ranger-regles-d-alias', regles: reglesCochees });

  /** La case d'une vérification, ses collections cibles quand il y en a plusieurs, puis ses dossiers à voir et ses nuances. */
  function lignesDeLaVerification(regles: readonly RegleProposee[]): HTMLElement[] {
    const { source, type, cible } = regles[0];
    const duGroupe = (r: Pick<RegleDAlias, 'source' | 'type'>): boolean => r.source === source && r.type === type;
    const verification = verifications.find(duGroupe);
    const coche = caseACocher(reglesCochees.some(duGroupe), (cochee) => {
      reglesCochees = [...reglesCochees.filter((r) => !duGroupe(r)), ...(cochee ? verification?.aCocher ?? [] : [])];
      envoyerLesRegles();
    });
    const phrase = phraseDeLigne();
    phrase.append(TEXTES.signalerSansAlias(type === 'COLOR'), nomEnCode(source), TEXTES.sansAliasVers, regles.length === 1 ? nomEnCode(cible) : TEXTES.collectionsCochees);
    const ligne = element('label');
    ligne.className = 'config-ligne';
    ligne.append(coche, phrase, detailDeLigne(verification ? TEXTES.variablesSignalees(verification.variables) : ''));
    const lignes: HTMLElement[] = [ligne];
    if (regles.length > 1) lignes.push(listeDesCibles(regles, () => { coche.checked = reglesCochees.some(duGroupe); }));
    const cibles = reglesCochees.filter(duGroupe).map((regle) => regle.cible);
    if (cibles.length > 0) {
      // Un dossier sans variable à signaler ne pose aucune question : la réponse ne changerait rien.
      lignes.push(...dossiersAVoir.filter((dossier) => duGroupe(dossier) && dossier.nombre > 0).map((dossier) => ligneDuDossierAVoir(dossier, cibles)));
    }
    lignes.push(...nuances.filter((n) => duGroupe(n) && n.dossiers.length > 0 && reglesCochees.some((r) => memeRegle(r, n))).flatMap(lignesDesNuances));
    return lignes;
  }

  function listeDesCibles(regles: readonly RegleProposee[], cocheLeGroupe: () => void): HTMLElement {
    const cibles = liste();
    cibles.append(...regles.map((regle) => {
      const ligne = ligneEnRetrait('label');
      const coche = caseACocher(reglesCochees.some((r) => memeRegle(r, regle)), (cochee) => {
        reglesCochees = [...reglesCochees.filter((r) => !memeRegle(r, regle)), ...(cochee ? [{ source: regle.source, cible: regle.cible, type: regle.type }] : [])];
        cocheLeGroupe();
        envoyerLesRegles();
      });
      const nom = phraseDeLigne();
      nom.append(nomEnCode(regle.cible));
      if (regle.cible === regle.source) nom.append(TEXTES.memeCollection);
      ligne.append(coche, nom, detailDeLigne(TEXTES.compteDeLaCible(regle.alias)));
      return ligne;
    }));
    return cibles;
  }

  function ligneDuDossierAVoir({ source, type, dossier, nombre, ailleurs, ailleursSur, choix, avecAlias }: DossierAVoir, cibles: readonly string[]): HTMLElement {
    const ligne = element('div');
    ligne.className = 'config-ligne config-groupe config-dossier';
    // Un dossier répondu dont une variable a reçu un alias ne dit plus qu'il n'en a aucun.
    const [debut, milieu] = TEXTES.variablesDuDossier(nombre);
    const phrase = avecAlias
      ? [TEXTES.dossierRepondu, nomEnCode(dossier), TEXTES.compteDuDossier(nombre)]
      : [debut, nomEnCode(dossier), milieu, cibles.length === 1 ? nomEnCode(cibles[0]) : TEXTES.collectionsCochees, TEXTES.fautIlSignaler(nombre)];
    const repondre = (reponse: 'voulu' | 'signaler' | null): void => {
      reglesCochees = choisirUnDossier(reglesCochees, source, type, dossier, reponse);
      envoyerLesRegles();
    };
    const bascule = creerBascule<'voulu' | 'signaler'>({
      etiquette: TEXTES.etiquetteDuDossier(dossier),
      choix: [{ valeur: 'voulu', libelle: TEXTES.cEstVoulu }, { valeur: 'signaler', libelle: TEXTES.signaler }],
      ...(choix === undefined ? {} : { actif: choix }),
      auClic: repondre,
    });
    if (choix === undefined) for (const bouton of bascule.boutons.values()) bouton.setAttribute('aria-pressed', 'false');
    // Le bouton enfoncé retire la réponse : la bascule du socle ne dit rien d'un second clic sur lui.
    else bascule.boutons.get(choix)!.addEventListener('click', () => repondre(null));
    ligne.append(element('span'), phraseEtDetail(phrase, avecAlias ? [] : [TEXTES.dansLesAutresDossiers(ailleurs, ailleursSur)]), bascule.element);
    return ligne;
  }

  function lignesDesNuances({ source, cible, type, dossiers, associations }: DossiersDesNuances): HTMLElement[] {
    const regle = { source, cible, type };
    const modes = collectionsDesModes.find((c) => c.nom === source)?.modes ?? [];
    const rangees = reglesCochees.find((r) => memeRegle(r, regle))?.modesDesDossiers;
    const enVigueur = dossiers.map((dossier) => ({
      dossier,
      mode: (rangees ? rangees.find((a) => a.dossier === dossier)?.mode : associations.find((a) => a.dossier === dossier)?.mode) ?? null,
    }));
    const cle = JSON.stringify(['nuances', source, cible, type]);
    const contenu = liste();
    contenu.append(...enVigueur.map(({ dossier, mode }) => ligneDeDossier(dossier, modes, mode ?? '', (choisi) => {
      const suivantes = enVigueur.flatMap((autre) => {
        const retenu = autre.dossier === dossier ? choisi || null : autre.mode;
        return retenu === null ? [] : [{ dossier: autre.dossier, mode: retenu }];
      });
      reglesCochees = reglesCochees.map((r) => (memeRegle(r, regle) ? { ...r, modesDesDossiers: suivantes } : r));
      envoyerLesRegles();
      poserLesAlias();
    })));
    const ligne = ligneEnRetrait('div');
    ligne.append(
      creerDepliage(TEXTES.modesDesDossiers, depliees.get(cle) ?? false, contenu, (ouvert) => depliees.set(cle, ouvert)),
      phraseEtDetail([TEXTES.proposerSelonLeMode(type), nomEnCode(cible), TEXTES.selonLeMode],
        detailDesModes(enVigueur.map(({ dossier, mode }) => ({ dossier, mode: modes.find((m) => m.id === mode)?.nom ?? null })))),
    );
    return [ligne, contenu];
  }

  /** Les paires proposées avec le choix rangé de chacune ; un choix sans réponse n'appuie aucun bouton. */
  function poserLesPaires(): void {
    sectionDesPaires.hidden = (paires ?? []).length === 0;
    listeDesPaires.replaceChildren(...(paires ?? []).map((paire) => {
      const rangee = choixDePaires.find(({ collection, a, b }) => collection === paire.collection && a === paire.a && b === paire.b);
      const ligne = element('div');
      ligne.className = 'config-ligne config-paire';
      const groupe = (chemin: string): HTMLElement => nomEnCode(`${paire.collection}/${chemin}`);
      const choix = creerBascule<ChoixDeLaPaire>({
        etiquette: TEXTES.etiquetteDeLaPaire,
        choix: [{ valeur: 'comparer', libelle: TEXTES.comparerLesGroupes }, { valeur: 'independants', libelle: TEXTES.groupesIndependants }],
        ...(rangee === undefined ? {} : { actif: rangee.choix }),
        auClic: (valeur) => versSandbox({ type: 'ranger-choix-de-paire', collection: paire.collection, a: paire.a, b: paire.b, choix: valeur }),
      });
      ligne.append(phraseEtDetail([groupe(paire.a), ' et ', groupe(paire.b)], [TEXTES.detailDeLaPaire(paire.differences, paire.gardees)]), choix.element);
      return ligne;
    }));
  }

  /** La ligne unique des modes des styles : sa case, la collection des variables, puis le mode de chaque dossier. */
  function ligneDesTailles(dossiers: readonly string[]): HTMLElement {
    const T = TEXTES_STYLES_LIES;
    const lues = collectionsDesModes.map((c) => ({ cle: c.cle, modes: [...c.modes], etat: 'lue' as const }));
    const proposees = modesDesDossiersProposes({ collections: lues }, dossiers);
    const rangees = choixDesJeux.modesDesDossiers;
    const enVigueur: readonly AssociationDeMode[] = rangees ?? proposees;
    const collection = collectionsDesModes.find((c) => c.cle === (rangees?.[0]?.collection ?? (collectionChoisie || proposees[0]?.collection)));
    const deLaCollection = (cle: string): AssociationDeMode[] => modesDesDossiersProposes({ collections: lues.filter((c) => c.cle === cle) }, dossiers);
    const envoyer = (modesDesDossiers: readonly AssociationDeMode[]): void => {
      choixDesJeux = { ...choixDesJeux, modesDesDossiers };
      versSandbox({ type: 'ranger-modes-des-jeux', modesDesDossiers });
      poserLesStyles();
    };
    const nomDuMode = (dossier: string): string | null => {
      const association = enVigueur.find((a) => a.dossier === dossier);
      return collectionsDesModes.find((c) => c.cle === association?.collection)?.modes.find((m) => m.id === association?.mode)?.nom ?? null;
    };
    // Sans aucun mode reconnu, la ligne arrive ouverte ; elle le reste ensuite, même quand un choix en reconnaît.
    if (!depliees.has('tailles') && enVigueur.length === 0 && proposees.length === 0) depliees.set('tailles', true);

    const contenu = element('div');
    const choisir = ligneEnRetrait('div');
    const choix = phraseDeLigne();
    choix.append(T.collectionDesVariables, choixDeMode(
      [...(collection ? [] : [{ valeur: '', libelle: T.choisir }]), ...collectionsDesModes.map(({ cle, nom }) => ({ valeur: cle, libelle: nom }))],
      collection?.cle ?? '',
      (cle) => {
        if (!cle) return;
        collectionChoisie = cle;
        envoyer(deLaCollection(cle));
      },
    ));
    choisir.append(element('span'), choix, detailDeLigne());
    contenu.append(choisir);
    if (collection) {
      contenu.append(...dossiers.map((dossier) => ligneDeDossier(dossier, collection.modes,
        enVigueur.find((a) => a.dossier === dossier && a.collection === collection.cle)?.mode ?? '',
        (mode) => envoyer([...enVigueur.filter((a) => a.dossier !== dossier), ...(mode ? [{ dossier, collection: collection.cle, mode }] : [])]))));
    }

    const coche = caseACocher(enVigueur.length > 0, (cochee) => {
      const suivantes = cochee && collection ? deLaCollection(collection.cle) : [];
      if (!cochee || suivantes.length > 0) return envoyer(suivantes);
      // Rien à cocher sans un mode reconnu : la case reste décochée et la ligne montre où choisir.
      depliees.set('tailles', true);
      poserLesStyles();
    });
    const phrase = collection ? [T.proposerDesVariablesDe, nomEnCode(collection.nom), T.pourLesTailles] : [T.proposerDesVariablesPourLesTailles];
    const detail = collection
      ? detailDesModes([...dossiers].map((dossier) => ({ dossier, mode: nomDuMode(dossier) })))
      : [T.choisirLaCollection];
    const ligne = element('div');
    ligne.className = 'config-ligne config-modes';
    const chevron = creerDepliage(TEXTES.modesDesDossiers, depliees.get('tailles') ?? false, contenu, (ouvert) => depliees.set('tailles', ouvert));
    ligne.append(chevron, coche, phraseEtDetail(phrase, detail));
    const bloc = element('div');
    bloc.append(ligne, contenu);
    return bloc;
  }

  /** Les styles par écran : au plus trois exemples du fichier, la ligne des modes, puis les propriétés à comparer. */
  function poserLesStyles(): void {
    sectionDesStyles.hidden = (jeux ?? []).length === 0;
    if (sectionDesStyles.hidden) return;
    const dossiers = [...new Set(jeux!.flatMap((jeu) => jeu.dossiers))];
    const styles = exemple?.styles.slice(0, 3) ?? [];
    const cites = exemple?.dossiers.slice(0, 3) ?? [];
    aideDesStyles.textContent = exemple ? TEXTES.versionsDUnStyle(enListe(styles), styles.length, exemple.styles.length, exemple.nom) : '';
    aideDesStyles.hidden = exemple === null;
    aideDesChamps.textContent = exemple ? TEXTES.champsAComparer(exemple.nom, cites[0], cites[cites.length - 1]) : '';
    aideDesChamps.hidden = exemple === null;
    listeDesModes.hidden = collectionsDesModes.length === 0;
    listeDesModes.replaceChildren(...(collectionsDesModes.length === 0 ? [] : [ligneDesTailles(dossiers)]));
    listeDesChamps.replaceChildren(...champs.map(({ cle, differents, sur }) => {
      const ligne = element('label');
      ligne.className = 'config-ligne config-champ';
      ligne.append(
        caseACocher(choixDesJeux.champs.includes(cle), (coche) => versSandbox({ type: 'ranger-champ-de-jeu', champ: cle as ChampDeJeu, coche })),
        phraseDeLigne(TEXTES.nomDuChamp[cle] ?? cle),
        detailDeLigne(TEXTES.detailDuChamp(differents, sur)),
      );
      return ligne;
    }));
  }

  /** Les dossiers proposés, puis ceux que le designer a cochés et qui ne se proposent plus. */
  function poserLesComposants(): void {
    const meme = (a: DossierDeComposants, b: DossierDeComposants): boolean => a.collection === b.collection && a.dossier === b.dossier;
    const proposes = dossiersProposes ?? [];
    const lignes: readonly (DossierDeComposants & Partial<DossierDeComposantsPropose>)[] = [...proposes, ...dossiersCoches.filter((coche) => !proposes.some((propose) => meme(propose, coche)))];
    sectionDesComposants.hidden = lignes.length === 0;
    listeDesComposants.replaceChildren(...lignes.map(({ collection, dossier, sousDossiers }) => {
      const ligne = element('label');
      ligne.className = 'config-ligne';
      const phrase = phraseDeLigne();
      phrase.append(nomEnCode(`${collection}/${dossier}`));
      ligne.append(caseACocher(dossiersCoches.some((coche) => meme(coche, { collection, dossier })), (cochee) => {
        dossiersCoches = [...dossiersCoches.filter((coche) => !meme(coche, { collection, dossier })), ...(cochee ? [{ collection, dossier }] : [])];
        versSandbox({ type: 'ranger-dossiers-de-composants', dossiers: dossiersCoches });
      }), phrase, detailDeLigne(sousDossiers === undefined ? '' : TEXTES_ALIAS.dossiersDeComposants.nombre(sousDossiers)));
      return ligne;
    }));
  }

  function poserLesTextes(): void {
    sectionDesTextes.hidden = !espaces;
    if (!espaces) return void listeDesEspaces.replaceChildren();
    const ligne = element('label');
    ligne.className = 'config-ligne config-espaces';
    ligne.append(
      caseACocher(choixDesJeux.espaces, (coche) => versSandbox({ type: 'ranger-regle-des-espaces', coche })),
      phraseDeLigne(TEXTES.signalerLesEspaces),
      detailDeLigne(TEXTES.textesAvecEspace(espaces)),
    );
    listeDesEspaces.replaceChildren(ligne);
  }

  function recevoir(message: MessageDeLibrary): void {
    reglesCochees = message.rangees;
    reglesProposees = message.proposees ?? reglesProposees;
    verifications = message.verifications ?? verifications;
    nuances = message.dossiersDesAlias ?? nuances;
    dossiersAVoir = message.dossiersHorsRegle ?? dossiersAVoir;
    paires = message.paires ?? paires;
    choixDePaires = message.choixDePaires ?? choixDePaires;
    jeux = message.jeux ?? jeux;
    champs = message.champsDesJeux ?? champs;
    if (message.exempleDeStyles !== undefined) exemple = message.exempleDeStyles;
    espaces = message.espaces ?? espaces;
    choixDesJeux = message.choixDesJeux ?? choixDesJeux;
    collectionsDesModes = message.collectionsDesModes ?? collectionsDesModes;
    if (message.dossiersDeComposants) {
      dossiersCoches = message.dossiersDeComposants.choisis ?? [];
      dossiersProposes = message.dossiersDeComposants.proposes ?? dossiersProposes;
    }
    if (message.proposees !== undefined) lectureEchouee = message.lectureEchouee === true;
    poserLesAlias();
    poserLesPaires();
    poserLesComposants();
    poserLesStyles();
    poserLesTextes();
  }

  const rienARegler = (): boolean => !lectureEchouee && reglesProposees?.length === 0 && paires?.length === 0 && jeux?.length === 0 && espaces === 0 && sectionDesComposants.hidden;

  return { panneau, recevoir, phrase: () => (rienARegler() ? TEXTES.rienARegler : TEXTES.phraseLibrary) };
}
