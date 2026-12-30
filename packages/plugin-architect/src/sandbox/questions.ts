/**
 * Le domaine `questions` : la réponse du designer à une question du moteur, et la
 * correction qu'elle tire.
 *
 * `repondre` choisit un candidat de la question (par sa clé, sinon par son nom
 * quand le candidat n'a pas de clé). Le sandbox en fait une correction exacte,
 * de la forme de celles du kit (`avant` et `aRelire.avant` : le nom de la
 * variable encore liée ; `cible` et `aRelire.axes` : relus dans le relevé de
 * l'analyse), et la retient dans l'analyse courante : `appliquer-corrections`
 * la trouve alors par l'identifiant de la question. Une réponse hors des
 * candidats, une question inconnue ou une analyse périmée rend `correction:
 * null`. `annuler-reponse` retire la correction. Rien ne s'écrit dans le
 * document ici. Une identité qui n'est pas la courante est ignorée.
 *
 * Une question à champ libre (`question.saisie`, C89 à C91) n'a pas de candidat : le designer écrit un nom pour chaque cible, et
 * `question` porte alors la clé de la cible (`cleDeCible`). Le nom passe par `validerUnNomDeCalque` avec le type de chaque calque de la cible ; un refus
 * rend `correction: null` et sa raison (`refus`), sans rien retenir. Un nom admis devient une correction `nom-de-calque`, retenue sous
 * cette clé, de la forme de celles du kit (`cible.layers` : tous les calques de la cible).
 */
import { correctionDeCouleurDIcone, couleurARelire, emplacementDUnC92, lectureComplete, validerUnNomDeCalque, type CibleDeSaisie, type Constat, type Correction, type LayerLu, type RefusDeNom, type ReleveDeComposant } from '@ucm-kit/core/controles';

import { lireLaCleDeCible, type DemandeDeQuestions } from '../messages/questions';
import { analyseCourante, analyseFinalisee, constatDeLaQuestion, fixerUneCorrection, releveDeLAnalyse } from './analyse';
import { correctionDuTexteModifiable, REPONSE_FIXE, REPONSE_MODIFIABLE } from '../textesSansPropriete';
import { correctionDeProprieteFixe } from '../regles';
import type { Traiter } from './contexte';

export const TYPES: readonly DemandeDeQuestions['type'][] = ['repondre', 'annuler-reponse'];

const chaine = (valeur: unknown): string | undefined => (typeof valeur === 'string' && valeur !== '' ? valeur : undefined);

/** La correction exacte qu'une réponse tire, ou `null` quand le relevé ne porte plus ce que le constat vise. */
function correctionDeLaReponse(constat: Constat, reponse: string, releve: ReleveDeComposant | null): Correction | null {
  const candidat = constat.question?.candidats.find((entree) => (entree.cle !== undefined ? entree.cle === reponse : entree.nom === reponse));
  if (!candidat || !releve) return null;
  if (constat.code === 'C12' || constat.code === 'C13') {
    const jeu = chaine(constat.faits.jeu);
    const propriete = chaine(constat.faits.propriete);
    const ancienne = chaine(constat.faits.avant);
    const declaration = propriete && releve.proprietes.filter((entree) => entree.nom === propriete && entree.type === 'VARIANT');
    if (!jeu || jeu !== releve.jeu.nom || !releve.jeu.id || !propriete || !ancienne || !declaration || declaration.length !== 1
      || !declaration[0].valeurs?.includes(ancienne) || declaration[0].valeurs.includes(candidat.nom)) return null;
    const variantsAnciens = releve.variants.filter((entree) => entree.valeurs[propriete] === ancienne).map(({ id }) => id);
    if (variantsAnciens.length === 0 || variantsAnciens.length !== constat.variants.length
      || variantsAnciens.some((id) => !constat.variants.includes(id))) return null;
    return {
      id: constat.question?.id ?? constat.id, sorte: 'nom-de-valeur',
      cible: { layer: releve.jeu.id, champ: propriete }, avant: ancienne,
      apres: { nom: candidat.nom },
      aRelire: { regle: 'Le designer a choisi cette valeur parmi les candidats du moteur.', avant: ancienne },
    };
  }
  // C104 : « Ce texte doit être modifiable » tire la création de la propriété de texte. L'autre réponse ne tire rien : le geste « Garder » range la carte.
  if (constat.code === 'C104') return candidat.cle === REPONSE_MODIFIABLE ? correctionDuTexteModifiable(constat, releve) : null;
  if (constat.code === 'C105') return correctionDeProprieteFixe(constat, releve, candidat.cle);
  // C32 mot inconnu (P55) : la réponse range le mot dans le choix du composant, sans toucher au nom d'aucun token. Le jeu est celui du relevé courant ; un constat qui nomme un autre jeu ne tire rien.
  const motDeVariante = constat.code === 'C22' && constat.faits.motif === 'mot-de-variante';
  if ((constat.code === 'C32' && constat.faits.motif === 'mot-inconnu') || motDeVariante) {
    const mot = chaine(constat.faits.mot);
    const jeu = constat.faits.jeu;
    if (!mot || candidat.cle === undefined || !releve.jeu.id || (jeu !== undefined && jeu !== releve.jeu.nom)) return null;
    if (motDeVariante && candidat.cle === '') return null;
    return {
      id: constat.question?.id ?? constat.id, sorte: 'mot-de-variante',
      cible: { layer: releve.jeu.id, champ: 'mots' }, avant: mot,
      apres: { nom: motDeVariante ? `${constat.faits.axe} = ${constat.faits.valeur}` : candidat.nom, cle: candidat.cle },
      aRelire: { regle: 'Le designer a dit ce que ce mot du nom désigne.', avant: mot },
    };
  }
  const apres = { ...(candidat.cle === undefined ? {} : { cle: candidat.cle }), nom: candidat.nom };
  const regle = 'Le designer a choisi ce token parmi les candidats du moteur.';
  // C92 décrit son emplacement dans le relevé (le calque peint, y compris sous une pièce, dont le constat n'a pas de variant) : la réponse construit la correction de la proposition du kit.
  if (constat.code === 'C92') {
    const emplacement = emplacementDUnC92(releve, constat);
    return emplacement && apres.cle !== undefined ? correctionDeCouleurDIcone(emplacement, constat.question?.id ?? constat.id, { cle: apres.cle, nom: apres.nom }, regle) : null;
  }
  if (constat.layers.length !== 1 || constat.variants.length === 0) return null;
  const variant = releve.variants.find(({ id }) => id === constat.variants[0]);
  const layer = variant?.layers.find(({ id }) => id === constat.layers[0]);
  if (!variant || !layer) return null;
  const token = chaine(constat.faits.token) ?? (constat.code === 'C59' ? chaine(constat.faits.variable) : undefined)
    ?? (constat.code === 'C86' ? chaine(constat.faits.ancienne) : undefined);
  if (token) {
    const champLiaison = chaine(constat.faits.champ);
    if (!champLiaison) return null;
    const indice = typeof constat.faits.indice === 'number' ? constat.faits.indice : undefined;
    const plageDebut = typeof constat.faits.plageDebut === 'number' ? constat.faits.plageDebut : undefined;
    const plageFin = typeof constat.faits.plageFin === 'number' ? constat.faits.plageFin : undefined;
    const surcharge = chaine(constat.faits.surcharge);
    const liaison = layer.liaisons.find((entree) => entree.variable.nom === token && entree.champ === champLiaison
      && entree.indice === indice && entree.plage?.debut === plageDebut && entree.plage?.fin === plageFin && entree.surcharge?.id === surcharge);
    if (!liaison) return null;
    return {
      id: constat.question?.id ?? constat.id, sorte: 'liaison',
      // Une liaison posée par une surcharge s'écrit sur le layer de l'instance qu'elle peint.
      cible: { layer: liaison.surcharge?.id ?? layer.id, champ: liaison.champ, ...(liaison.indice === undefined ? {} : { indice: liaison.indice }), ...(liaison.plage ? { plage: liaison.plage } : {}), variable: liaison.variable.cle },
      avant: liaison.variable.nom, apres, aRelire: { axes: variant.valeurs, regle, avant: liaison.variable.nom },
    };
  }
  const champ = chaine(constat.faits.champ);
  if (!champ) return null;
  const indice = typeof constat.faits.indice === 'number' ? constat.faits.indice : undefined;
  const plage = typeof constat.faits.plageDebut === 'number' && typeof constat.faits.plageFin === 'number'
    ? { debut: constat.faits.plageDebut, fin: constat.faits.plageFin } : undefined;
  // Une question de propagation (C24) peut viser un champ déjà lié à une autre variable : la relecture doit la retrouver. Une liaison de surcharge peint un enfant, pas ce champ.
  const lie = layer.liaisons.find((entree) => !entree.surcharge && entree.champ === champ && entree.indice === indice
    && entree.plage?.debut === plage?.debut && entree.plage?.fin === plage?.fin);
  // C29 : la valeur lue accompagne la correction, et un token proche dit que la valeur change.
  const valeur = constat.code === 'C29' && typeof constat.faits.valeur === 'number' ? constat.faits.valeur : undefined;
  return {
    id: constat.question?.id ?? constat.id, sorte: 'liaison',
    cible: { layer: layer.id, champ, ...(indice === undefined ? {} : { indice }), ...(plage ? { plage } : {}), ...(lie ? { variable: lie.variable.cle } : {}) },
    avant: lie?.variable.nom ?? null, apres,
    aRelire: {
      ...(lie ? {} : couleurARelire(layer, champ, indice, plage)),
      axes: variant.valeurs, regle: valeur !== undefined && constat.faits.proche === 1 ? 'Le designer a choisi un token proche. La valeur change.' : regle,
      avant: lie?.variable.nom ?? null, ...(valeur === undefined ? {} : { valeur }),
    },
  };
}

/** Les calques du relevé par identifiant : ceux de l'hôte et ceux des pièces dont il pose le maître. */
function calquesDuReleve(releve: ReleveDeComposant): Map<string, LayerLu> {
  const calques = new Map<string, LayerLu>();
  const variants = [...releve.variants, ...(releve.wrappers ?? []).flatMap((piece) => piece.variants)];
  for (const variant of variants) for (const layer of variant.layers ?? []) calques.set(layer.id, layer);
  return calques;
}

/**
 * La référence de propriété qui pilote la cible, que l'écriture relira avant de renommer : celle que la cible porte pour C91, la propriété de texte
 * pour C90, la première référence du calque pour C89 (l'ordre du kit). Celle de C91 vient de la cible : sa ligne de faits n'a plus le rang de la cible quand une cible @icons est retirée.
 */
function referenceDeLaCible(constat: Constat, cible: CibleDeSaisie, layer: LayerLu): string | undefined {
  if (constat.code === 'C91') return cible.reference;
  if (constat.code === 'C90') return layer.references?.characters;
  return layer.references?.visible ?? layer.references?.characters ?? layer.references?.mainComponent;
}

/** Ce que la saisie `reponse` donne pour la cible `rang` : la correction `nom-de-calque`, la raison du refus, ou rien quand la cible n'existe plus. */
function correctionDeLaSaisie(constat: Constat, rang: number, cle: string, reponse: string, releve: ReleveDeComposant | null): { correction: Correction | null; refus?: RefusDeNom } {
  const cible = constat.question?.saisie?.cibles[rang];
  if (!cible || !releve) return { correction: null };
  // Un relevé borné ne porte qu'une partie des variants : le nom ne s'écrirait que sur les homologues lus.
  if (!lectureComplete(releve)) return { correction: null };
  const calques = calquesDuReleve(releve);
  if (cible.layers.length === 0 || cible.layers.some((id) => !calques.has(id))) return { correction: null };
  // Le nom s'écrit sur chaque calque de la cible : il doit valoir pour le type de chacun (« Rectangle » est un nom par défaut du rectangle, pas de la frame).
  const verdicts = cible.layers.map((id) => validerUnNomDeCalque(reponse, calques.get(id)!.type));
  const refuse = verdicts.find((entree) => !entree.valide);
  if (refuse && !refuse.valide) return { correction: null, refus: refuse.raison };
  const verdict = verdicts[0];
  if (!verdict.valide) return { correction: null, refus: verdict.raison };
  const avant = cible.noms[0] ?? '';
  const reference = referenceDeLaCible(constat, cible, calques.get(cible.layers[0])!);
  return {
    correction: {
      id: cle, sorte: 'nom-de-calque', cible: { layer: cible.layers[0], layers: cible.layers }, avant, apres: { nom: verdict.nom },
      aRelire: { regle: 'Le designer a écrit ce nom pour ce layer.', avant, ...(reference === undefined ? {} : { reference }) },
    },
  };
}

export const traiter: Traiter<DemandeDeQuestions> = async (demande, contexte) => {
  const courante = analyseCourante();
  if (!courante || courante.sujet !== demande.analyse.sujet || courante.generation !== demande.analyse.generation) return;
  if (!analyseFinalisee(demande.analyse)) return;
  const cible = lireLaCleDeCible(demande.question);
  const constat = constatDeLaQuestion(demande.analyse, cible?.question ?? demande.question);
  const repondu = (correction: Correction | null, refus?: RefusDeNom): void => contexte.envoyer({
    type: 'question-repondue', analyse: demande.analyse, question: demande.question, correction, ...(refus === undefined ? {} : { refus }),
  });
  if (!constat) return repondu(null);
  if (demande.type === 'annuler-reponse') {
    fixerUneCorrection(demande.analyse, demande.question, null);
    return repondu(null);
  }
  if (cible !== null && constat.question?.saisie) {
    const saisie = correctionDeLaSaisie(constat, cible.rang, demande.question, demande.reponse, releveDeLAnalyse(demande.analyse));
    if (saisie.refus === undefined) fixerUneCorrection(demande.analyse, demande.question, saisie.correction);
    return repondu(saisie.correction, saisie.refus);
  }
  const correction = correctionDeLaReponse(constat, demande.reponse, releveDeLAnalyse(demande.analyse));
  fixerUneCorrection(demande.analyse, demande.question, correction);
  repondu(correction);
};
