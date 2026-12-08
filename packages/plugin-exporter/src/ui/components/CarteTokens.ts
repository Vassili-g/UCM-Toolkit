
/** Carte de la commande tokens et de son résultat. */
import type { PluginMessage } from '../../messages';
import type { CarteCommandeUi, OptionsCarteConcrete } from './CarteCommande';
import { createCarteCommande } from './CarteCommande';

/** Le message de tokens, dépouillé de son enveloppe. */
type MessageTokens = Extract<PluginMessage, { type: 'tokens' }>;

/** Ce que le routeur UI pilote sur la carte des tokens. */
export interface CarteTokensUi extends CarteCommandeUi {
  afficher(message: MessageTokens): void;
  /** Revient à l'état d'avant le résumé : aucun geste tant que le sandbox n'a pas compté. */
  attendreLeResume(): void;
}

/** N'autorise l'analyse que lorsque le fichier contient des variables. */
export function createCarteTokens({
  onAnalyser,
}: OptionsCarteConcrete): CarteTokensUi {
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

  return {
    ...carte,

    afficher({ resume: texte, presents }: MessageTokens) {
      resume.textContent = texte;
      carte.analyser.hidden = !presents;
    },

    attendreLeResume() {
      carte.reinitialiser();
      resume.textContent = EN_LECTURE;
      carte.analyser.hidden = true;
    },
  };
}
