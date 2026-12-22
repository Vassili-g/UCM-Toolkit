/** Le panneau du mode Tokens monté avec sa section « À faire » ; `demandes` reçoit chaque constat que « Ne plus garder » renvoie. */
import { monterAFaire } from '../../src/ui/structure/aFaire';
import { GROUPES } from '../../src/ui/structure/lecture';
import { monterLePanneauDesTokens } from '../../src/ui/tokens/panneau';

export function monterLePanneauAFaire() {
  const demandes: string[] = [];
  const bloc = () => document.createElement('div');
  const panneau = monterLePanneauDesTokens({ racine: bloc(), nomenclature: { questions: bloc(), renommages: bloc(), remises: bloc() }, auChangement() {} });
  const hotes = Object.fromEntries(GROUPES.map((groupe) => [groupe, panneau.hote(groupe)])) as Parameters<typeof monterAFaire>[0];
  const aFaire = monterAFaire(hotes, panneau.ignores, () => {}, {
    ignorerPourLaPalette() {}, ignorerDansLeFichier() {}, nePlusIgnorerLeConstat() {}, nePlusIgnorerLeRole() {}, nePlusGarderUnEcart: (id) => demandes.push(id),
  });
  return { aFaire, panneau, demandes };
}
