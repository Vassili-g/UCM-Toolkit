/** Produit le corpus public depuis les dessins inventés, sans capture ni contrat enregistré. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CAS_DES_LABORATOIRES, construireCasDeLaboratoire } from '../../../plugin-socle/tests/generateur/casLaboratoires';
import { exporterLeDocument } from './documentDuBanc';
import { segmentInvente } from './segmentInvente';
import { chargerReference, type ContratDuCorpus, type FamilleAdmise } from './redondance';

export const CHEMIN_REFERENCE = join(__dirname, '../../redondance.reference.json');
export const lireReference = (contenu = readFileSync(CHEMIN_REFERENCE, 'utf8')): FamilleAdmise[] => chargerReference(contenu.replace(/^\uFEFF/, ''));

/** Les cas de refus n'ont pas de contrat. Les cas acceptés gardent leur nom, même quand ils partagent un dessin. */
export async function chargerCorpus(): Promise<ContratDuCorpus[]> {
  const dessins = [{ nom: '.Pastille', document: segmentInvente() }];
  for (const cas of CAS_DES_LABORATOIRES) {
    if (cas.attendu === 'refus') continue;
    const construit = construireCasDeLaboratoire(cas);
    if (construit.type === 'dessin') dessins.push({ nom: `${cas.groupe}/${cas.id}`, document: construit.document });
  }
  const corpus: ContratDuCorpus[] = [];
  for (const { nom, document } of dessins) {
    const { contrat } = await exporterLeDocument(document);
    if (nom !== '.Pastille' && contrat.variants.length < 2 && !Object.keys(contrat.pieces ?? {}).length) continue;
    // La date ne décrit aucun fait du dessin et ferait périmer les empreintes à chaque lecture.
    delete contrat.meta.exportedAt;
    corpus.push({ nom, contrat });
  }
  return corpus;
}
