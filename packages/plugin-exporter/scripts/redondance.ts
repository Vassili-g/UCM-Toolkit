/** Affiche les candidats de compacité sans rendre leur présence bloquante. */
import { gzipSync } from 'node:zlib';
import { chargerCorpus, lireReference } from '../tests/aides/corpusRedondance';
import { detecterRedondance } from '../tests/aides/redondance';

async function rapport(): Promise<void> {
  const corpus = await chargerCorpus();
  const { candidats, inutiles } = detecterRedondance(corpus, lireReference());
  const serialises = corpus.map(({ contrat }) => Buffer.from(JSON.stringify(contrat)));
  const octets = serialises.reduce((total, contrat) => total + contrat.length, 0);
  const comprimes = serialises.reduce((total, contrat) => total + gzipSync(contrat, { level: 9 }).length, 0);
  console.log(`Corpus : ${corpus.length} contrats inventés, ${octets} octets, ratio gzip ${(comprimes / octets).toFixed(3)}.`);
  console.log(`Candidats : ${candidats.length}. Références inutiles : ${inutiles.length}.`);
  console.log('Le gain estimé compte une table et un renvoi {$c:0} par occurrence, hors adresses des pertes.');
  for (const candidat of candidats) {
    console.log(`${candidat.contrat} | ${candidat.famille} | ${candidat.empreinte}`);
    console.log(`${candidat.occurrences} occurrences, ${candidat.octets} octets par bloc, gain estimé ${candidat.gainTable} octets.`);
    console.log(`Chemins : ${candidat.chemins.map((chemin) => JSON.stringify(chemin)).join(', ')}`);
    if (candidat.raison) console.log(`Raison admise : ${candidat.raison}`);
  }
  for (const entree of inutiles) console.log(`Inutile : ${entree.famille} | ${entree.raison}`);
}

rapport().catch((erreur: unknown) => {
  console.error(`Rapport indisponible : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
});
