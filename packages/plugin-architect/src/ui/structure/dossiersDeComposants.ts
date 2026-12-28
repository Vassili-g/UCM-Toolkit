/**
 * La question « Réunir les constats par composant ? » (P58, 11.9), en tête d'Alias tant que le designer n'a pas répondu. Les cases
 * arrivent cochées. Réunir range les dossiers cochés, « Ne pas réunir » range une réponse vide ; la réponse se change
 * ensuite dans la Configuration, onglet Library.
 */
import { rangerLesAlias } from '@ucm-kit/core/controles';
import type { Constat } from '../../messages/commun';
import type { DossierDeComposants, DossierDeComposantsPropose } from '@ucm-kit/core/controles';
import { morceauMention, morceauTexte, type CarteDeConstat } from '@ucm-kit/core/referentiel';
import { creerCarteDeConstat } from 'ucm-plugin-socle/src/ui/CarteDeConstat';
import type { DossiersDeComposantsLus } from '../../messages/structure';
import { remplacerLaCarte } from '../ignores';
import { TEXTES } from '../textes';
import { TEXTES_ALIAS } from '../textes/alias';
import type { CarteDeSection } from '../virtualisation';
import { ACTIONS_D_ALIAS } from './alias';
import { variableDuNom } from './carte';

const T = TEXTES_ALIAS.dossiersDeComposants;
export const cleDuDossier = ({ collection, dossier }: DossierDeComposants): string => JSON.stringify([collection, dossier]);

/** Vrai quand la question se pose : des dossiers à proposer, et aucune réponse rangée. */
export const demandeLesDossiers = (lus: DossiersDeComposantsLus | undefined, constats: readonly Constat[]): lus is DossiersDeComposantsLus => lus !== undefined && lus.choisis === null && lus.proposes.length > 0 && rangerLesAlias(constats).length !== rangerLesAlias(constats, lus.proposes).length;

export interface QuestionDesDossiers {
  /** La carte de la question, ou aucune. */
  cartes(lus: DossiersDeComposantsLus | undefined, constats: readonly Constat[]): readonly CarteDeSection[];
  figer(figees: boolean): void;
}

export function monterLaQuestionDesDossiers(repondre: (dossiers: readonly DossierDeComposants[]) => void): QuestionDesDossiers {
  const coches = new Set<string>();
  let figees = false;
  let constats: readonly Constat[] = [];
  let initialises = new Set<string>();
  let posee: { element: HTMLElement; readonly proposes: readonly DossierDeComposantsPropose[] } | null = null;

  const donnees = (proposes: readonly DossierDeComposantsPropose[]): CarteDeConstat => ({
    id: 'dossiers-de-composants', tete: { gabarit: 'question' }, ou: [], titre: [morceauTexte(T.titre)], quoi: [morceauTexte(T.description(rangerLesAlias(constats).length, rangerLesAlias(constats, proposes.filter(p => coches.has(cleDuDossier(p)))).length))],
    objets: {
      forme: 'objets', cases: true, ...(figees ? { casesInactives: true } : {}),
      lignes: proposes.map((propose) => {
        const nom = `${propose.collection}/${propose.dossier}`;
        return { id: cleDuDossier(propose), nom: [morceauMention(variableDuNom(nom, { horsUcm: true }))], nomAccessible: `${nom}, ${T.nombre(propose.sousDossiers)}`, avant: { texte: T.nombre(propose.sousDossiers) }, cochee: coches.has(cleDuDossier(propose)) };
      }),
    },
    actions: [
      { id: ACTIONS_D_ALIAS.valider, libelle: T.reunir, principale: true, inactive: figees || !proposes.some((propose) => coches.has(cleDuDossier(propose))) },
      { id: ACTIONS_D_ALIAS.garder, libelle: T.nePasReunir, inactive: figees },
    ],
  });

  function dessiner(proposes: readonly DossierDeComposantsPropose[]): HTMLElement {
    const cocher = (cles: readonly string[], cochee: boolean): void => {
      for (const cle of cles) if (cochee) coches.add(cle); else coches.delete(cle);
      redessiner();
    };
    const element = creerCarteDeConstat(donnees(proposes), {
      ligneCochee: (cle, cochee) => cocher([cle], cochee),
      toutesCochees: (cochee) => cocher(proposes.map(cleDuDossier), cochee),
      action(id) {
        if (figees) return;
        if (id === ACTIONS_D_ALIAS.garder) repondre([]);
        else repondre(proposes.filter((propose) => coches.has(cleDuDossier(propose))).map(({ collection, dossier }) => ({ collection, dossier })));
      },
    }, TEXTES.carteDeConstat);
    element.classList.add('constat-question');
    return element;
  }

  function redessiner(): void {
    if (posee) posee.element = remplacerLaCarte(posee.element, dessiner(posee.proposes));
  }

  return {
    cartes(lus, recus) {
      constats = recus;
      posee = null;
      if (!demandeLesDossiers(lus, constats)) return [];
      for (const propose of lus.proposes) { const cle = cleDuDossier(propose); if (!initialises.has(cle)) coches.add(cle); }
      initialises = new Set(lus.proposes.map(cleDuDossier));
      return [{ cle: 'dossiers-de-composants', question: true, creer: () => (posee = { element: dessiner(lus.proposes), proposes: lus.proposes }).element }];
    },
    figer(suivantes) {
      if (suivantes === figees) return;
      figees = suivantes;
      redessiner();
    },
  };
}
