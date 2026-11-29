/**
 * Exécute la section D du stress test F2 (chaîne sandbox et écran, 27 cas D1 à D4 et le composite D5-1) hors de `npm test`.
 *
 *   npm run stress:structure [-- --cas D2-3] [-- --serie D2]
 *
 * Écrit `_local/stress/f2-structure/chaine.txt` et `chaine.json` : par cas, la propriété, le verdict et les écarts avec leur
 * rattachement, puis le total par série D1 à D5 et par propriété. Un cas qui lève est un écart `exception`, jamais un arrêt.
 * Un écart de cas `mesure` se compte à part (colonne « en attente » du plan). Le script sort sans erreur malgré les écarts, car il
 * mesure l'existant. Le `.json` ne diffère d'une exécution à l'autre que par les durées.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { casDeLaChaine, type CasDeChaine, type ResultatDeChaine } from './casDeLaChaine';
import { rattacher, vueDeLEcran } from './signatures';
import { corpsDuRapport, detailDeLException } from '../rapportDeChaine';
import type { EcartRapporte, LigneDeCas } from '../rapportDeChaine';
import type { VueDEcart } from '../signaturesCommunes';

const argument = (nom: string): string | undefined => {
  const rang = process.argv.indexOf(nom);
  return rang >= 0 ? process.argv[rang + 1] : undefined;
};
const seulCas = argument('--cas');
const seuleSerie = argument('--serie');

const commandeDe = (id: string): string => `npm run stress:structure -- --cas ${id}`;

function ecartsDuResultat(definition: CasDeChaine, resultat: ResultatDeChaine): EcartRapporte[] {
  return resultat.ecran.map((ecart) => {
    const vue: VueDEcart = vueDeLEcran(definition.id, ecart);
    const { ids, resume } = rattacher(vue);
    return { cas: vue.cas, propriete: vue.propriete, sorte: vue.sorte, detail: vue.detail, nombre: ecart.nombre ?? 1, connu: ids, resume, verdict: definition.verdict, commande: commandeDe(definition.id) };
  });
}

async function executerUnCas(definition: CasDeChaine): Promise<LigneDeCas> {
  const debut = performance.now();
  let resultat: ResultatDeChaine | undefined;
  let exception: EcartRapporte | undefined;
  try {
    resultat = await definition.executer();
  } catch (erreur) {
    const detail = detailDeLException(erreur);
    const vue: VueDEcart = { cas: definition.id, propriete: definition.propriete, sorte: 'exception', detail };
    const { ids, resume } = rattacher(vue);
    exception = { cas: definition.id, propriete: definition.propriete, sorte: 'exception', detail, nombre: 1, connu: ids, resume, verdict: definition.verdict, commande: commandeDe(definition.id) };
  }
  const ecarts = resultat ? ecartsDuResultat(definition, resultat) : [exception!];
  const echouees = ecarts.reduce((somme, ecart) => somme + ecart.nombre, 0);
  return {
    cas: definition.id, serie: definition.operateur, propriete: definition.propriete, verdict: definition.verdict,
    ...(definition.question ? { question: definition.question } : {}), ...(definition.hypothese ? { hypothese: definition.hypothese } : {}),
    description: definition.description, verifiees: resultat?.verifiees ?? 0, echouees, tient: ecarts.length === 0, ecarts, notes: resultat?.notes ?? [],
    millisecondes: Math.round(performance.now() - debut),
  };
}

function rapportTexte(lignes: readonly LigneDeCas[], millisecondes: number): string {
  return `${[`Chaîne du stress test F2 : ${lignes.length} cas exécutés sur ${casDeLaChaine().length}, ${(millisecondes / 1000).toFixed(1)} s.`, ...corpsDuRapport(lignes)].join('\n')}\n`;
}

async function principal(): Promise<void> {
  const debut = performance.now();
  const retenus = casDeLaChaine().filter((definition) => (seulCas === undefined || definition.id === seulCas) && (seuleSerie === undefined || definition.operateur === seuleSerie));
  if (retenus.length === 0) {
    console.error(`Aucun cas pour ${seulCas ?? seuleSerie}.`);
    process.exitCode = 1;
    return;
  }
  const lignes: LigneDeCas[] = [];
  for (const definition of retenus) lignes.push(await executerUnCas(definition));
  const millisecondes = performance.now() - debut;
  const dossier = path.resolve(__dirname, '../../../../../_local/stress/f2-structure');
  mkdirSync(dossier, { recursive: true });
  const texte = rapportTexte(lignes, millisecondes);
  if (seulCas === undefined && seuleSerie === undefined) {
    writeFileSync(path.join(dossier, 'chaine.txt'), texte);
    writeFileSync(path.join(dossier, 'chaine.json'), `${JSON.stringify({ millisecondes: Math.round(millisecondes), cas: lignes }, null, 2)}\n`);
  }
  process.stdout.write(seulCas === undefined && seuleSerie === undefined ? texte.split('\n').slice(0, 40).join('\n') + `\n(rapport complet : ${path.join(dossier, 'chaine.txt')})\n` : texte);
}

principal().catch((erreur) => {
  console.error(erreur);
  process.exitCode = 1;
});
