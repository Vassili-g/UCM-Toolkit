/**
 * L'atelier du Worker des tokens : il garde la lecture d'une génération, réhydratée une fois, et rend le résultat de chaque requête par
 * les fonctions que le sandbox appelait pour une case et pour Publier. La lecture est un seul objet pour toute la génération : les
 * mémoires de `tokens/` (le contenu complet, la référence de la garde, les verdicts) sont indexées par cet objet et servent d'une
 * requête à l'autre. L'atelier ne lit rien dans Figma ; il ne connaît ni les messages du Worker ni sa file.
 *
 * Il reprend l'enchaînement de `construireEtMontrer` et de `changerLeChoix` (`code.ts`) : le contenu construit, son aplati, les
 * changements contre la base et l'annonce du format. Le sandbox garde le sien tant que la case 2.3 du plan P48 ne le retire pas ;
 * `tests/calculDesTokens.test.ts` compare les deux.
 */
import type { RequeteDeTokens, ResultatDeCalculDeTokens } from '../messages';
import { changementsDuContenu } from '../tokens/baseDesChangements';
import { construireLeContenu, verifierLExport } from '../tokens/contenuConstruit';
import { annonceDuFormat } from '../tokens/exportTokens';
import type { LectureDesVariables } from '../tokens/exportTokens';
import { rehydraterLInstantane } from '../tokens/instantane';
import { aplatirLeContenu } from '../tokens/rangement';
import { vueDuChoix } from '../tokens/vueDuChoix';

type Gardee = Pick<Extract<RequeteDeTokens, { type: 'lecture' }>, 'generation' | 'depot' | 'envoi' | 'contrats'> & {
  readonly lecture: LectureDesVariables;
  /** L'aplati et le jumeau du dernier contenu construit : les contrats qui arrivent redessinent les changements sans le reconstruire. */
  base: { aplati: NonNullable<ReturnType<typeof aplatirLeContenu>>; jumeau: Parameters<typeof changementsDuContenu>[2] } | null;
};

export interface AtelierDeTokens {
  /** Rend le résultat de la requête ; lève quand le calcul lève (le Worker le rend en `echec`). */
  servir(requete: RequeteDeTokens): ResultatDeCalculDeTokens;
}

export function creerAtelierDeTokens(): AtelierDeTokens {
  let gardee: Gardee | null = null;

  function changementsDeLaBase(garde: Gardee) {
    return garde.base === null ? null : changementsDuContenu(garde.base.aplati, garde.depot, garde.base.jumeau, garde.envoi, garde.contrats);
  }

  return {
    servir(requete) {
      if (requete.type === 'lecture') {
        // Une lecture plus ancienne que celle qu'il garde ne la remplace pas.
        if (gardee !== null && requete.generation < gardee.generation) return { type: 'perimee' };
        gardee = { generation: requete.generation, lecture: rehydraterLInstantane(requete.instantane), depot: requete.depot, envoi: requete.envoi, contrats: requete.contrats, base: null };
        return { type: 'lue' };
      }
      const garde = gardee;
      if (garde === null || requete.generation !== garde.generation) return { type: 'perimee' };
      switch (requete.type) {
        case 'vue':
          return { type: 'vue', vue: vueDuChoix(garde.lecture, requete.choix) };
        case 'contenu': {
          const construit = construireLeContenu(garde.lecture, requete.choix, garde.depot);
          const aplati = construit.contenu === null ? null : aplatirLeContenu(construit.contenu);
          garde.base = aplati === null ? null : { aplati, jumeau: construit.verdict?.jumeau ?? null };
          return { type: 'contenu', construit, changements: changementsDeLaBase(garde), annonce: construit.contenu === null ? null : annonceDuFormat(construit.contenu) };
        }
        case 'contrats':
          garde.contrats = requete.contrats;
          return { type: 'changements', changements: changementsDeLaBase(garde) };
        case 'verifier':
          return { type: 'verifie', verdict: verifierLExport(garde.lecture, requete.choix, requete.empreinte) };
      }
    },
  };
}
