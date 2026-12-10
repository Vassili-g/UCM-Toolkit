/** Une analyse de `BaliseAction` avec la pose du sceau, sur un fichier de test : les messages `sceau` envoyés et l'identité de l'analyse. */
/* eslint-disable @typescript-eslint/no-explicit-any -- les messages du sandbox dépassent les types du plugin */
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { analyseCourante } from '../../src/sandbox/analyse';
import type { Rangement } from '../../src/sandbox/sceau';
import { analyserDocument, type OptionsDAnalyse } from '../generateur/analyserDocument';
import { baliseAction } from '../../../plugin-socle/tests/generateur/baliseAction';

export interface OptionsDeLAnalyse { readonly declaration?: string; readonly ignores?: readonly string[]; readonly doc?: ReturnType<typeof baliseAction>; readonly hotes?: boolean; readonly lecteurs?: OptionsDAnalyse['lecteurs'] }

/** Ce que l'aide demande à un fichier de test : `fichierDeTest` et `figmaDeLaMarque` le rendent tous deux. */
export interface FichierAnalysable {
  rangerLesIgnores(cles: readonly string[]): unknown;
  rangement(): Rangement;
}

export async function analyserEtPoser(fichier: FichierAnalysable, options: OptionsDeLAnalyse = {}) {
  const messages: any[] = [];
  if (options.ignores) fichier.rangerLesIgnores(options.ignores);
  await analyserDocument(options.doc ?? baliseAction(), {
    declaration: options.declaration ?? texteDeLArchitectureDuFichier(true), sceau: fichier.rangement, messages,
    ...(options.ignores ? { ignores: options.ignores } : {}), ...(options.hotes ? { hotes: true } : {}), ...(options.lecteurs ? { lecteurs: options.lecteurs } : {}),
  });
  return { sceaux: messages.filter(({ type }) => type === 'sceau'), identite: analyseCourante()! };
}
