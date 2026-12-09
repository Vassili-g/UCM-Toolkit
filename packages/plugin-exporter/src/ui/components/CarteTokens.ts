
/** Collections locales cochables, alertes du fichier et compte du choix à publier. */
import type { PluginMessage } from '../../messages';
import type { CarteCommandeUi, OptionsCarteConcrete } from './CarteCommande';
import { createCarteCommande } from './CarteCommande';
import { normalizeName, type SelectionDeTokens } from '@ucm-kit/core/format';
import type { ReleveDesCollections } from '../../tokens/collections';
import { cocherUneCollection, rapprocherLeChoix, rangerLeChoix, type EtatDuChoix } from '../../tokens/choix';
import { creerCarteCochable, creerIntertitre, creerPileDeCarte } from 'ucm-plugin-socle/src/ui/CarteCochable';
import { creerAlerte, creerPastilleDeCompte } from 'ucm-plugin-socle/src/ui/Alerte';
import { TEXTES } from '../textes';

/** Le message de tokens, dépouillé de son enveloppe. */
type MessageTokens = Extract<PluginMessage, { type: 'tokens' }>;

/** Ce que le routeur UI pilote sur la carte des tokens. */
export interface CarteTokensUi extends CarteCommandeUi {
  afficher(message: MessageTokens): void;
  /** Revient à l'état d'avant le résumé : aucun geste tant que le sandbox n'a pas compté. */
  attendreLeResume(): void;
  recevoirCollections(releve: ReleveDesCollections): void;
  recevoirChoix(message: Extract<PluginMessage, { type: 'choix' }>): void;
  resumeDuChoix(): string | null;
  aucuneCollection(): boolean;
  alerteDuChoix(): string | null;
}

/** N'autorise l'analyse que lorsque le fichier contient des variables. */
export function createCarteTokens({
  onAnalyser,
  onChoix,
}: OptionsCarteConcrete & { onChoix?: (choix: SelectionDeTokens) => void }): CarteTokensUi {
  const carte = createCarteCommande({
    surtitre: 'Tokens du fichier',
    libelleAnalyse: 'Analyser les tokens du fichier',
    varianteAnalyse: 'secondary',
    onAnalyser,
    fichier: 'tokens.json',
  });
  carte.element.className = 'carte-commande carte-tokens';

  const resume = document.createElement('p');
  resume.className = 'tokens-resume';
  const EN_LECTURE = 'Lecture des variables du fichier…';
  resume.textContent = EN_LECTURE;

  carte.sujet.append(resume);

  const alertes = document.createElement('div');
  alertes.className = 'tokens-alertes';
  const liste = document.createElement('div');
  liste.className = 'tokens-collections';
  const element = document.createElement('div');
  element.append(alertes, liste, carte.element);
  let releve: ReleveDesCollections | null = null;
  let etat: EtatDuChoix | null = null;
  let publication: SelectionDeTokens | null = null;
  let nonLu = true;
  let occupee = false;
  let alerte: string | null = null;

  const nombre = (n: number, mot: string) => `${n} ${mot}${n === 1 ? '' : 's'}`;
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
    carte.analyser.hidden = true;
    const surtitre = carte.element.querySelector('.carte-surtitre');
    if (surtitre) (surtitre as HTMLElement).hidden = true;
    alertes.replaceChildren();
    liste.replaceChildren();
    alerte = null;
    for (const nom of etat.apparues.collections) alertes.append(creerAlerte('info', { titre: `La collection « ${nom} » vient d’apparaître. Vérifiez sa case.` }));
    for (const nom of etat.apparues.libraries) alertes.append(creerAlerte('info', { titre: `La library « ${nom} » vient d’apparaître. Vérifiez sa case.` }));
    if (!nonLu && publication) {
      const publie = rapprocherLeChoix(releve, publication);
      // Les entrées sans paire ne décrivent aucun élément du fichier ouvert.
      const comparable = (e: EtatDuChoix) => rangerLeChoix({ ...e, sansPaire: { collections: [], libraries: [] } });
      if (JSON.stringify(comparable(etat)) !== JSON.stringify(comparable(publie))) {
        alertes.append(creerAlerte('info', { titre: `${TEXTES.publication.alerteChoix} Vérifiez les cases.` }));
      }
      if (!etat.collections.some(restreinte) && publie.collections.some(c => c.origine !== 'apparue' && restreinte(c))) {
        alerte = 'Tout est coché. La dernière publication écarte des éléments de ce fichier. Vérifiez les cases.';
        alertes.append(creerAlerte('verifier', { titre: alerte }));
      }
    }
    liste.append(creerIntertitre('Collections'));
    for (const c of etat.collections) {
      const collection = releve.collections.find(({ id }) => id === c.id)!;
      const variables = c.exportee && c.dossiers.length
        ? `${nombre(compte(c), 'variable')} sur ${collection.nombreDeVariables}`
        : nombre(collection.nombreDeVariables, 'variable');
      const modes = collection.modes.filter(m => !c.modes.includes(normalizeName(m.name)));
      const meta = `${variables} · ${!c.exportee ? 'non publiée' : modes.length === 1 ? '1 mode' : modes.map(m => m.name).join(', ')}`;
      const constats = releve.constats.filter(constat => constat.variables.some(v => v.collectionId === c.id));
      const carteCollection = creerCarteCochable({
        libelleDeLaCase: `Exporter ${c.nom}`, depliable: false, pile: creerPileDeCarte(c.nom, [meta]),
        droite: constats.length ? [creerPastilleDeCompte(constats.length, constats.some(p => p.bloquant) ? 'bloquant' : 'verifier')] : [],
        auChangement(coche) {
          if (nonLu || occupee || !etat) return;
          etat = cocherUneCollection(etat, c.id, coche);
          rendre();
          onChoix?.(rangerLeChoix(etat));
        },
      });
      carteCollection.poserLEtat(!c.exportee ? 'vide' : restreinte(c) ? 'partiel' : 'coche');
      carteCollection.poserEcartee(!c.exportee);
      carteCollection.caseACocher.disabled = nonLu || occupee;
      liste.append(carteCollection.element);
    }
  }

  return {
    ...carte,
    element,
    marquerOccupee(valeur) {
      occupee = valeur;
      carte.marquerOccupee(valeur);
      for (const caseACocher of Array.from(liste.querySelectorAll<HTMLInputElement>('input'))) caseACocher.disabled = nonLu || valeur;
    },
    changerDeSujet() {
      carte.changerDeSujet();
      releve = null;
      etat = null;
      publication = null;
      nonLu = true;
      alerte = null;
      alertes.replaceChildren();
      liste.replaceChildren();
    },

    afficher({ resume: texte, presents }: MessageTokens) {
      resume.textContent = texte;
      carte.analyser.hidden = releve !== null || !presents;
    },

    attendreLeResume() {
      carte.reinitialiser();
      resume.textContent = EN_LECTURE;
      carte.analyser.hidden = true;
    },
    recevoirCollections(valeur) {
      releve = valeur;
      etat = null;
      nonLu = true;
      alerte = null;
      publication = null;
      liste.replaceChildren();
      alertes.replaceChildren();
      carte.analyser.hidden = true;
    },
    recevoirChoix(message) {
      etat = message.etat;
      nonLu = message.nonLu;
      publication = message.publication ?? null;
      rendre();
    },
    resumeDuChoix() {
      if (!releve || !etat) return null;
      const cochees = etat.collections.filter(c => c.exportee);
      return `${nombre(cochees.reduce((somme, c) => somme + compte(c), 0), 'variable')} · ${nombre(cochees.length, 'collection')}`;
    },
    aucuneCollection: () => etat !== null && !etat.collections.some(c => c.exportee),
    alerteDuChoix: () => alerte,
  };
}
