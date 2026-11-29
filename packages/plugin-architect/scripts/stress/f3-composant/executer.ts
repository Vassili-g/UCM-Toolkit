/**
 * Exécute la section D du stress test F3 et F4 (chaîne sandbox, écran et écriture, 67 cas) hors de `npm test`.
 *
 *   npm run stress:composant [-- --cas D1-3] [-- --serie D2]
 *
 * Écrit `_local/stress/f3-composant/chaine.txt` et `chaine.json` : par cas, la propriété, le verdict et les écarts avec leur
 * rattachement, puis le total par série D1 à D6 et par propriété. Un cas qui lève est un écart `exception`, jamais un arrêt.
 * Un écart de cas `mesure` se compte à part (colonne « en attente » du plan). Le script sort sans erreur malgré les écarts, car il mesure l'existant.
 *
 * Il mesure aussi les opérateurs du kit (`operateurs.ts`, 800 cas environ) et rend leur tableau à part de celui de la chaîne, avec
 * `operateurs.txt` et `operateurs.json` dans le même dossier. Ces deux fichiers ne portent aucune durée, pour que deux exécutions
 * donnent les mêmes octets ; les durées vont à l'écran et dans `operateurs-durees.json`.
 *
 *   npm run stress:composant -- --operateur K4   (opérateurs seuls, rien n'est écrit ; une lettre ou un opérateur)
 *   npm run stress:composant -- --cas K4-3       (un cas des opérateurs ; un identifiant D1-3 vise la chaîne)
 *
 * Le générateur de composants (lot L17, `../generateur/executer.ts`) tourne à la suite, ou seul avec l'un de ses arguments :
 *
 *   npm run stress:composant -- --graine 1729 --nombre 500    (le grand tirage, écarts réduits ; `--sans-reduction` les laisse entiers)
 *   npm run stress:composant -- --generateur                  (graine 1729, 500 cas)
 *   npm run stress:composant -- --rejouer <cas ou réduit.json>
 *
 * Il écrit son rapport dans `_local/stress/generateur/`. Un argument de la chaîne ou des opérateurs (`--cas`, `--serie`, `--operateur`)
 * le laisse de côté, et un argument du générateur laisse de côté la chaîne et les opérateurs.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { casDeLaChaine, type CasDeChaine, type ResultatDeChaine } from './casDeLaChaine';
import { agreger, detailTexte, GRAINE_PAR_DEFAUT, mesurerLesOperateurs, rapportJson, rapportTexte, tableau } from './operateurs';
import { lancerLeGenerateur, veutLeGenerateur } from '../generateur/executer';
import { rattacher, vueDeComparer, vueDeLEcran } from './signatures';
import { corpsDuRapport, detailDeLException } from '../rapportDeChaine';
import type { EcartRapporte, LigneDeCas } from '../rapportDeChaine';
import type { VueDEcart } from '../signaturesCommunes';

const argument = (nom: string): string | undefined => {
  const rang = process.argv.indexOf(nom);
  return rang >= 0 ? process.argv[rang + 1] : undefined;
};
const seulCas = argument('--cas');
const seuleSerie = argument('--serie');
const seulOperateur = argument('--operateur');
const casDeChaine = (id: string): boolean => /^D\d+-\d+$/.test(id);
const argumentsDeF3 = seulCas !== undefined || seuleSerie !== undefined || seulOperateur !== undefined;
const veutF3 = argumentsDeF3 || !veutLeGenerateur();
const veutLeGenerateurAussi = veutLeGenerateur() || !argumentsDeF3;
const veutLaChaine = veutF3 && seulOperateur === undefined && (seulCas === undefined || casDeChaine(seulCas));
const veutLesOperateurs = veutF3 && seuleSerie === undefined && (seulOperateur !== undefined || seulCas === undefined || !casDeChaine(seulCas));

function ecartsDuResultat(definition: CasDeChaine, resultat: ResultatDeChaine): EcartRapporte[] {
  const commande = `npm run stress:composant -- --cas ${definition.id}`;
  const rapporte = (vue: VueDEcart, nombre: number): EcartRapporte => {
    const { ids, resume } = rattacher(vue);
    return { cas: vue.cas, propriete: vue.propriete, sorte: vue.sorte, detail: vue.detail, nombre, connu: ids, resume, verdict: definition.verdict, commande };
  };
  return [
    ...resultat.ecran.map((ecart) => rapporte(vueDeLEcran(definition.id, ecart), ecart.nombre ?? 1)),
    ...resultat.ecarts.map((ecart) => rapporte(vueDeComparer(definition.id, definition.propriete, ecart), 1)),
  ];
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
    exception = { cas: definition.id, propriete: definition.propriete, sorte: 'exception', detail, nombre: 1, connu: ids, resume, verdict: definition.verdict, commande: `npm run stress:composant -- --cas ${definition.id}` };
  }
  const ecarts = resultat ? ecartsDuResultat(definition, resultat) : [exception!];
  const echouees = ecarts.reduce((somme, ecart) => somme + ecart.nombre, 0);
  return {
    cas: definition.id, serie: definition.operateur, propriete: definition.propriete, verdict: definition.verdict,
    ...(definition.question ? { question: definition.question } : {}), description: definition.description,
    verifiees: resultat?.verifiees ?? 0, echouees, tient: ecarts.length === 0, ecarts, notes: resultat?.notes ?? [],
    millisecondes: Math.round(performance.now() - debut),
  };
}

function rapportDeLaChaine(lignes: readonly LigneDeCas[], millisecondes: number): string {
  return `${[`Chaîne du stress test F3 et F4 : ${lignes.length} cas exécutés sur ${casDeLaChaine().length}, ${(millisecondes / 1000).toFixed(1)} s.`, ...corpsDuRapport(lignes)].join('\n')}\n`;
}

function mesurerLesOperateursEtRendre(dossier: string): void {
  const debut = performance.now();
  const mesures = mesurerLesOperateurs(GRAINE_PAR_DEFAUT, { operateur: seulOperateur, cas: seulCas });
  const lignes = agreger(mesures);
  const sortie = [`Opérateurs du kit F3 et F4 : ${mesures.length} cas, ${((performance.now() - debut) / 1000).toFixed(1)} s.`, '', tableau(lignes, true), ''];
  if (seulOperateur === undefined && seulCas === undefined) {
    writeFileSync(path.join(dossier, 'operateurs.txt'), rapportTexte(mesures, GRAINE_PAR_DEFAUT));
    writeFileSync(path.join(dossier, 'operateurs.json'), `${JSON.stringify(rapportJson(mesures, GRAINE_PAR_DEFAUT), null, 2)}\n`);
    writeFileSync(path.join(dossier, 'operateurs-durees.json'), `${JSON.stringify(Object.fromEntries(lignes.map((l) => [l.operateur, Math.round(l.millisecondes)])), null, 2)}\n`);
    sortie.push(`(détail nommé : ${path.join(dossier, 'operateurs.txt')})`);
  } else {
    sortie.push(detailTexte(mesures));
  }
  process.stdout.write(`${sortie.join('\n')}\n`);
}

async function principal(): Promise<void> {
  const dossier = path.resolve(__dirname, '../../../../../_local/stress/f3-composant');
  mkdirSync(dossier, { recursive: true });
  if (veutLaChaine) {
    const debut = performance.now();
    const retenus = casDeLaChaine().filter((definition) => (seulCas === undefined || definition.id === seulCas) && (seuleSerie === undefined || definition.operateur === seuleSerie));
    const lignes: LigneDeCas[] = [];
    for (const definition of retenus) lignes.push(await executerUnCas(definition));
    const millisecondes = performance.now() - debut;
    const texte = rapportDeLaChaine(lignes, millisecondes);
    const complet = seulCas === undefined && seuleSerie === undefined;
    if (complet) {
      writeFileSync(path.join(dossier, 'chaine.txt'), texte);
      writeFileSync(path.join(dossier, 'chaine.json'), `${JSON.stringify({ millisecondes: Math.round(millisecondes), cas: lignes }, null, 2)}\n`);
    }
    process.stdout.write(complet ? `${texte.split('\n').slice(0, 40).join('\n')}\n(rapport complet : ${path.join(dossier, 'chaine.txt')})\n` : texte);
  }
  if (veutLesOperateurs) {
    if (veutLaChaine) process.stdout.write('\n');
    mesurerLesOperateursEtRendre(dossier);
  }
  if (veutLeGenerateurAussi) {
    if (veutLaChaine || veutLesOperateurs) process.stdout.write('\n');
    await lancerLeGenerateur();
  }
}

principal().catch((erreur) => {
  console.error(erreur);
  process.exitCode = 1;
});
