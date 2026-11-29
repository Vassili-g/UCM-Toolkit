/**
 * Le décompte des vérifications que les chaînes F2 et F3 partagent : un écart, un contrôle compté et les quatre gestes qui les
 * remplissent. Chaque chaîne fixe l'ensemble de ses sortes d'écart par `verificationsDe`.
 */

export interface EcartDeVerification<Sorte extends string> {
  readonly propriete: string;
  readonly sorte: Sorte;
  readonly detail: string;
  /** Les vérifications que cet écart réunit ; 1 par défaut. */
  readonly nombre?: number;
}

/** Un contrôle compté : ses écarts, et le nombre de vérifications qu'il a faites. */
export interface VerificationComptee<Sorte extends string> {
  verifiees: number;
  readonly ecarts: EcartDeVerification<Sorte>[];
}

export function verificationsDe<Sorte extends string>() {
  type Ecart = EcartDeVerification<Sorte>;
  type Verification = VerificationComptee<Sorte>;
  return {
    verification: (): Verification => ({ verifiees: 0, ecarts: [] }),
    /** Les vérifications échouées : la somme des vérifications que les écarts réunissent. */
    echouees: (v: Verification): number => v.ecarts.reduce((somme, ecart) => somme + (ecart.nombre ?? 1), 0),
    /** Ajoute les vérifications et les écarts de `autre` à `v`. */
    ajouterLesVerifications(v: Verification, ...autres: readonly Verification[]): Verification {
      for (const autre of autres) {
        v.verifiees += autre.verifiees;
        v.ecarts.push(...autre.ecarts);
      }
      return v;
    },
    verifier(v: Verification, tient: boolean, ecart: Ecart): void {
      v.verifiees++;
      if (!tient) v.ecarts.push(ecart);
    },
  };
}
