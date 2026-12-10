
/** Collections locales et libraries cochables, alertes du fichier et compte du choix à publier. */
import type { PluginMessage } from '../../messages';
import type { CarteCommandeUi } from './CarteCommande';
import { createCarteCommande } from './CarteCommande';
import { normalizeName, type SelectionDeTokens } from '@ucm-kit/core/format';
import type { ReleveDesCollections } from '../../tokens/collections';
import { cocherUneCollection, cocherUneLibrary, cocherUnDossier, cocherUnMode, cocherUneExtension, rapprocherLeChoix, rangerLeChoix, type EtatDuChoix } from '../../tokens/choix';
import type { VueDuChoix } from '../../tokens/vueDuChoix';
import type { ConflitDePublication } from '../../tokens/exportTokens';
import { creerCarteCochable, creerIntertitre, creerPileDeCarte, creerRangee, creerTitreDeRangees } from 'ucm-plugin-socle/src/ui/CarteCochable';
import { creerAlerte, creerPastilleDeCompte } from 'ucm-plugin-socle/src/ui/Alerte';
import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import { carteDeConflit, carteDeConstatDeCollection, carteDePoint } from '../constats';
import { TEXTES } from '../textes';
import type { ChangementsDuContenu } from '../../tokens/baseDesChangements';
import type { PointBloquant } from '../../tokens/contenuConstruit';
import { createBandeDesChangements } from './BandeDesChangements';

/** Ce que le routeur UI pilote sur la carte des tokens. */
export interface CarteTokensUi extends CarteCommandeUi {
  /** Revient à l'état d'avant la lecture des collections. */
  attendreLaLecture(): void;
  recevoirCollections(releve: ReleveDesCollections): void;
  recevoirChoix(message: Extract<PluginMessage, { type: 'choix' }>): void;
  recevoirModes(modes: Record<string, string>): void;
  /** Ce que le choix affiché change sur les cartes : nombre de variables des libraries, conflits, cibles illisibles. */
  recevoirVue(vue: VueDuChoix): void;
  /** Les changements du contenu construit contre sa base (6.1), que la bande sous les alertes montre ; `null` l'efface. */
  recevoirChangements(changements: ChangementsDuContenu | null): void;
  /** Les avertissements non bloquants de l'export, rangés « à vérifier » avec les alertes du fichier. */
  recevoirAvertissements(avertissements: readonly string[]): void;
  /** Les points bloquants de l'export, montrés en tête des alertes du fichier avant tout clic sur Publier. */
  recevoirBloquants(points: readonly PointBloquant[]): void;
  /** Le nombre de points bloquants du dernier contenu construit : le pied se grise s'il n'est pas nul. */
  pointsBloquants(): number;
  /** Vrai quand une valeur exportée atteint une cible de library illisible : la publication est refusée. */
  libraryIllisible(): boolean;
  resumeDuChoix(): string | null;
  aucuneCollection(): boolean;
  alerteDuChoix(): string | null;
}

/** La liste des collections et des libraries du fichier, avec les cases du choix. */
export function createCarteTokens({ onChoix, onActualiser }: { onChoix?: (choix: SelectionDeTokens) => void; onActualiser?: () => void } = {}): CarteTokensUi {
  const carte = createCarteCommande({
    surtitre: TEXTES.tokens.surtitre,
    fichier: 'tokens.json',
  });
  carte.element.className = 'carte-commande carte-tokens';

  const resume = document.createElement('p');
  resume.className = 'tokens-resume';
  const EN_LECTURE = TEXTES.tokens.lectureDuFichier;
  resume.textContent = EN_LECTURE;

  carte.sujet.append(resume);

  const alertes = document.createElement('div');
  alertes.className = 'tokens-alertes';
  const bande = createBandeDesChangements({ onActualiser: () => onActualiser?.() });
  const liste = document.createElement('div');
  liste.className = 'tokens-collections';
  const element = document.createElement('div');
  element.append(alertes, bande.element, liste, carte.element);
  let releve: ReleveDesCollections | null = null;
  let etat: EtatDuChoix | null = null;
  let publication: SelectionDeTokens | null = null;
  let nonLu = true;
  let occupee = false;
  let alerte: string | null = null;
  let modesDeclares: Record<string, string> = {};
  let vue: VueDuChoix | null = null;
  let changements: ChangementsDuContenu | null = null;
  let avertissements: readonly string[] = [];
  let bloquants: readonly PointBloquant[] = [];
  const depliees = new Set<string>();

  /** Les deux lignes grises d'une carte, séparées par le point médian de la maquette. */
  const ligneGrise = (gauche: string, droite: string) => `${gauche} · ${droite}`;
  const nombre = TEXTES.tokens.nombre;
  const restreinte = (c: EtatDuChoix['collections'][number]) => !c.exportee || Boolean(c.dossiers.length || c.modes.length || c.extensions.length);
  function compte(c: EtatDuChoix['collections'][number]): number {
    const collection = releve!.collections.find(({ id }) => id === c.id)!;
    return collection.nombreDeVariables - collection.dossiers
      .filter(({ segment }) => c.dossiers.includes(segment))
      .reduce((somme, dossier) => somme + dossier.nombreDeVariables, 0);
  }
  function rendre(): void {
    if (!releve || !etat) return;
    element.className = 'vue-tokens';
    carte.element.className = 'tokens-resultat';
    carte.sujet.hidden = true;
    const surtitre = carte.element.querySelector('.carte-surtitre');
    if (surtitre) (surtitre as HTMLElement).hidden = true;
    alertes.replaceChildren();
    liste.replaceChildren();
    alerte = null;
    bloquants.forEach((point, rang) => alertes.append(creerCarteDeConstat(carteDePoint(point, `bloquant-export-${rang}`), {}, TEXTES.carteDeConstat)));
    for (const nom of etat.apparues.collections) alertes.append(creerAlerte('info', { titre: TEXTES.tokens.collectionApparue(nom) }));
    for (const nom of etat.apparues.libraries) alertes.append(creerAlerte('info', { titre: TEXTES.tokens.libraryApparue(nom) }));
    (vue?.blocages ?? []).forEach((constat, rang) => alertes.append(creerCarteDeConstat(carteDeConstatDeCollection(constat, `blocage-${rang}`), {}, TEXTES.carteDeConstat)));
    if (!nonLu && publication) {
      const publie = rapprocherLeChoix(releve, publication);
      // Les entrées sans paire ne décrivent aucun élément du fichier ouvert.
      const comparable = (e: EtatDuChoix) => rangerLeChoix({ ...e, sansPaire: { collections: [], libraries: [] } });
      if (JSON.stringify(comparable(etat)) !== JSON.stringify(comparable(publie))) {
        alertes.append(creerAlerte('info', { titre: TEXTES.tokens.choixAVerifier }));
      }
      if (!etat.collections.some(restreinte) && publie.collections.some(c => c.origine !== 'apparue' && restreinte(c))) {
        alerte = TEXTES.tokens.toutCoche;
        alertes.append(creerAlerte('verifier', { titre: alerte }));
      }
    }
    for (const phrase of avertissements) alertes.append(creerAlerte('verifier', { texte: phrase }));
    rendreLaBande();
    liste.append(creerIntertitre(TEXTES.tokens.collections));
    for (const c of etat.collections) {
      const collection = releve.collections.find(({ id }) => id === c.id)!;
      const declaree = Object.prototype.hasOwnProperty.call(modesDeclares, c.prefixe);
      const variables = c.exportee && c.dossiers.length
        ? TEXTES.tokens.comptePartiel(nombre(compte(c), 'variable'), collection.nombreDeVariables)
        : nombre(collection.nombreDeVariables, 'variable');
      const modes = collection.modes.filter(m => !c.modes.includes(normalizeName(m.name)));
      const meta = ligneGrise(variables, !c.exportee ? TEXTES.tokens.nonPubliee : modes.length === 1 ? TEXTES.tokens.unMode : modes.map(m => m.name).join(', '));
      const constats = releve.constats.filter(constat => constat.variables.some(v => v.collectionId === c.id));
      const conflits = conflitsDe('collection', c.id);
      const carteCollection = creerCarteCochable({
        libelleDeLaCase: TEXTES.tokens.exporterCollection(c.nom), depliable: true, pile: creerPileDeCarte(c.nom, [meta]),
        deplie: depliees.has(c.id),
        auDepliage(ouverte) { if (ouverte) depliees.add(c.id); else depliees.delete(c.id); },
        droite: constats.length + conflits.length
          ? [creerPastilleDeCompte(constats.length + conflits.length, conflits.length || constats.some(p => p.bloquant) ? 'bloquant' : 'verifier')] : [],
        auChangement(coche) {
          if (nonLu || occupee || declaree || !etat) return;
          etat = cocherUneCollection(etat, c.id, coche);
          rendre();
          onChoix?.(rangerLeChoix(etat));
        },
      });
      carteCollection.poserLEtat(!c.exportee ? 'vide' : restreinte(c) ? 'partiel' : 'coche');
      carteCollection.poserEcartee(!c.exportee);
      carteCollection.caseACocher.disabled = nonLu || occupee || declaree;
      if (declaree) carteCollection.caseACocher.title = TEXTES.tokens.collectionDeclaree;
      const ajouterSection = (titre: string) => {
        carteCollection.corps.append(creerTitreDeRangees(titre));
      };
      const ajouterRangee = (libelle: string, coche: boolean, verrouillee: string | undefined, changer: (coche: boolean) => EtatDuChoix, nombre?: string) => {
        const rangee = creerRangee({ libelle, nombre, coche, verrouillee, auChangement(valeur) {
          if (nonLu || occupee || verrouillee || !etat) return;
          etat = changer(valeur);
          rendre();
          onChoix?.(rangerLeChoix(etat));
        } });
        rangee.caseACocher.disabled = nonLu || occupee || verrouillee !== undefined;
        carteCollection.corps.append(rangee.element);
      };
      if (collection.dossiers.length) {
        ajouterSection(TEXTES.tokens.dossiers);
        const coches = collection.dossiers.filter(d => !c.dossiers.includes(d.segment)).length;
        for (const dossier of collection.dossiers) {
          const coche = !c.dossiers.includes(dossier.segment);
          ajouterRangee(dossier.nom, coche, declaree && coche && coches === 1 ? TEXTES.tokens.dernierDossier : undefined,
            valeur => cocherUnDossier(etat!, c.id, dossier.segment, valeur), String(dossier.nombreDeVariables));
        }
      }
      if (collection.modes.length) {
        ajouterSection(TEXTES.tokens.modes);
        for (const mode of collection.modes) {
          const parDefaut = mode.modeId === collection.modeParDefaut;
          ajouterRangee(mode.name, !c.modes.includes(normalizeName(mode.name)),
            declaree ? TEXTES.tokens.modeDeclare : parDefaut ? TEXTES.tokens.modeParDefaut : undefined,
            valeur => cocherUnMode(etat!, c.id, mode.name, valeur, releve!), parDefaut ? TEXTES.tokens.parDefaut : undefined);
        }
      }
      if (collection.extensions.length) {
        ajouterSection(TEXTES.tokens.extensions);
        const ajouterExtensions = (extensions: typeof collection.extensions) => {
          for (const extension of extensions) {
            const nom = normalizeName(extension.nom);
            ajouterRangee(extension.nom, !c.extensions.includes(nom), c.verrouillees.includes(nom) ? TEXTES.tokens.extensionEcartee : undefined,
              valeur => cocherUneExtension(etat!, c.id, extension.nom, valeur, releve!));
            ajouterExtensions(extension.descendantes);
          }
        };
        ajouterExtensions(collection.extensions);
      }
      for (const dossier of collection.dossiers) {
        if (c.dossiers.includes(dossier.segment) && dossier.nombreDeVariablesQuiCitent > 0) {
          carteCollection.corps.append(creerAlerte('info', {
            titre: TEXTES.tokens.dossierCite(dossier.nombreDeVariablesQuiCitent, dossier.nom),
            texte: TEXTES.tokens.valeurConservee(dossier.nombreDeVariablesQuiCitent),
          }));
        }
      }
      ajouterLesConflits(carteCollection, conflits, 'collection', c.id);
      liste.append(carteCollection.element);
    }
    if (etat.libraries.length) liste.append(creerIntertitre(TEXTES.tokens.libraries));
    for (const l of etat.libraries) {
      const info = releve.libraries.find(({ key }) => key === l.key);
      if (!info) continue;
      const nom = info.nomDeLibrary ?? info.nom;
      const nombreDeVariables = vue?.libraries.find(({ key }) => key === l.key)?.nombreDeVariables ?? info.nombreDeVariables;
      const modes = info.modes.length === 1 ? TEXTES.tokens.unMode : info.modes.map(m => m.name).join(', ');
      const conflits = conflitsDe('library', l.key);
      const pile = creerPileDeCarte(nom, [ligneGrise(TEXTES.tokens.variablesCitees(nombreDeVariables), l.exportee ? modes : TEXTES.tokens.nonPubliee)]);
      const nature = document.createElement('span');
      nature.className = 'nature';
      nature.textContent = TEXTES.tokens.nature;
      pile[0].append(nature);
      const carteLibrary = creerCarteCochable({
        libelleDeLaCase: TEXTES.tokens.exporterLibrary(nom), depliable: true, pile,
        deplie: depliees.has(l.key),
        auDepliage(ouverte) { if (ouverte) depliees.add(l.key); else depliees.delete(l.key); },
        droite: conflits.length ? [creerPastilleDeCompte(conflits.length, 'bloquant')] : [],
        auChangement(coche) {
          if (nonLu || occupee || !etat) return;
          etat = cocherUneLibrary(etat, l.key, coche);
          rendre();
          onChoix?.(rangerLeChoix(etat));
        },
      });
      carteLibrary.poserLEtat(l.exportee ? 'coche' : 'vide');
      carteLibrary.poserEcartee(!l.exportee);
      carteLibrary.caseACocher.disabled = nonLu || occupee;
      const explication = document.createElement('p');
      explication.className = 'tokens-explication';
      explication.textContent = l.exportee ? TEXTES.tokens.libraryCochee : TEXTES.tokens.libraryDecochee;
      carteLibrary.corps.append(explication);
      ajouterLesConflits(carteLibrary, conflits, 'library', l.key);
      liste.append(carteLibrary.element);
    }
  }

  /** La bande range ses lignes dans l'ordre des cartes : les collections du choix, puis ses libraries. */
  function rendreLaBande(): void {
    const cartes = etat ? [
      ...etat.collections.map(({ prefixe, nom }) => ({ prefixe, nom })),
      ...etat.libraries.map(({ key, prefixe, nom }) => {
        const info = releve?.libraries.find((candidate) => candidate.key === key);
        return { prefixe, nom: info ? info.nomDeLibrary ?? info.nom : nom };
      }),
    ] : [];
    bande.mettre(changements, cartes);
  }

  /** Les conflits de la vue du choix dont la carte `id` de cette sorte est un porteur. */
  function conflitsDe(sorte: 'collection' | 'library', id: string): ConflitDePublication[] {
    return (vue?.conflits ?? []).filter(({ porteurs }) => porteurs.some(p => p.sorte === sorte && p.id === id));
  }
  function ajouterLesConflits(carteCochable: ReturnType<typeof creerCarteCochable>, conflits: ConflitDePublication[], sorte: 'collection' | 'library', id: string): void {
    conflits.forEach((conflit, rang) => {
      const porteur = conflit.porteurs.find(p => p.sorte === sorte && p.id === id)!;
      carteCochable.corps.append(creerCarteDeConstat(carteDeConflit(conflit, porteur, `conflit-${conflit.genre}-${rang}`), {}, TEXTES.carteDeConstat));
    });
  }

  return {
    ...carte,
    element,
    marquerOccupee(valeur) {
      occupee = valeur;
      carte.marquerOccupee(valeur);
      rendre();
    },
    changerDeSujet() {
      carte.changerDeSujet();
      releve = null;
      etat = null;
      publication = null;
      nonLu = true;
      alerte = null;
      depliees.clear();
      modesDeclares = {};
      vue = null;
      changements = null;
      avertissements = [];
      bloquants = [];
      bande.reinitialiser();
      alertes.replaceChildren();
      liste.replaceChildren();
    },

    attendreLaLecture() {
      carte.reinitialiser();
      resume.textContent = EN_LECTURE;
    },
    recevoirCollections(valeur) {
      releve = valeur;
      etat = null;
      nonLu = true;
      alerte = null;
      publication = null;
      vue = null;
      changements = null;
      avertissements = [];
      bloquants = [];
      rendreLaBande();
      liste.replaceChildren();
      alertes.replaceChildren();
    },
    recevoirChangements(valeur) {
      changements = valeur;
      rendreLaBande();
    },
    recevoirAvertissements(valeur) {
      if (valeur.length === avertissements.length && valeur.every((phrase, rang) => phrase === avertissements[rang])) return;
      avertissements = valeur;
      rendre();
    },
    recevoirBloquants(valeur) {
      if (JSON.stringify(valeur) === JSON.stringify(bloquants)) return;
      bloquants = valeur;
      rendre();
    },
    pointsBloquants: () => bloquants.length,
    recevoirChoix(message) {
      etat = message.etat;
      nonLu = message.nonLu;
      publication = message.publication ?? null;
      rendre();
    },
    recevoirModes(modes) {
      modesDeclares = modes;
      rendre();
    },
    recevoirVue(valeur) {
      vue = valeur;
      rendre();
    },
    libraryIllisible: () => (vue?.blocages.length ?? 0) > 0,
    resumeDuChoix() {
      if (!releve || !etat) return null;
      const cochees = etat.collections.filter(c => c.exportee);
      return TEXTES.tokens.resumeDuChoix(nombre(cochees.reduce((somme, c) => somme + compte(c), 0), 'variable'), nombre(cochees.length, 'collection'));
    },
    aucuneCollection: () => etat !== null && !etat.collections.some(c => c.exportee),
    alerteDuChoix: () => alerte,
  };
}
