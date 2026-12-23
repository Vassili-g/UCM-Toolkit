/** Les messages de l'arbre et du tableau des tokens : la lecture du relevé. */
import type { PhaseDeLecture } from '../lecture';
import type { Releve } from '../modele';

export type DemandeDArbre =
  /** `provisoire` : l'interface n'a aucun relevé, et montre d'abord celui des seules variables du fichier. */
  | { type: 'lire-releve'; demande: number; provisoire?: true }
  /** L'écran de chargement vient de céder à la première vue. */
  | { type: 'premiere-vue' }
  /** Arrête la lecture en cours ; aucun résultat partiel n'est publié. */
  | { type: 'annuler'; demande: number };

export type MessageDArbre =
  | { type: 'progression'; demande: number; phase: PhaseDeLecture; fait: number; total: number }
  /** Les variables du fichier, pendant que les cibles de leurs alias se lisent encore ; `releve` le remplace. */
  | { type: 'releve-provisoire'; demande: number; releve: Releve }
  | { type: 'releve'; demande: number; releve: Releve }
  /** La lecture a levé : l'interface garde le relevé précédent, signalé comme ancien. */
  | { type: 'lecture-echouee'; demande: number; message: string }
  | { type: 'annulation'; demande: number };
