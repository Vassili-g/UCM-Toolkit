/**
 * Ce que les signatures des stress tests F2, F3 et F8 partagent : la forme d'une signature, ce qu'elle voit d'un écart et le
 * rattachement qu'elle rend. Chaque chaîne garde ses signatures et sa règle de rattachement.
 */
export const NOUVEAU = 'nouveau';

/** Ce qu'une signature voit d'un écart. */
export interface VueDEcart {
  readonly cas: string;
  readonly propriete: string;
  /** Sorte d'un écart d'écran, ou sorte d'un écart de `comparer`. */
  readonly sorte: string;
  readonly detail: string;
}

export interface Signature {
  readonly ids: readonly string[];
  /** Ce que le rattachement dit en une phrase. */
  readonly resume: string;
  reconnait(vue: VueDEcart): boolean;
}

export interface Rattachement {
  readonly ids: readonly string[];
  readonly resume: string;
}

export const dit = (motif: RegExp) => (vue: VueDEcart): boolean => motif.test(vue.detail);
