/**
 * après un premier essai de création, quand toutes les variables sont créées sauf une
 * existante divergente, la feuille montre Garder / Remplacer mais le bouton Créer doit rester actif pour que la réponse parte.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLeNavigateur } from './outils/navigateurDeTest';
import { comme } from '../../plugin-socle/tests/aides/domDeTest';
import { monterCreation } from '../src/ui/preparation/creation';

poserLeNavigateur();

type Etat = 'a-creer' | 'existe-identique' | 'existe-divergente' | 'creee' | 'echec';
const noms = ['components/tag/a', 'components/tag/b', 'components/tag/c', 'components/tag/d', 'components/tag/e'];
const preparation = (etat: (rang: number) => Etat) => ({
  id: 'prep-tag',
  source: { fichier: 'Composants', cleDuFichier: null, jeu: { cle: 'cle:tag', nom: 'Tag' } },
  creeLe: '2026-12-01T10:00:00.000Z',
  regles: [],
  variables: noms.map((nom, rang) => ({ nom, type: 'COLOR' as const, cibles: { Light: `theme/info/${rang}` }, layers: 1, etat: etat(rang) })),
});

test('une variable existante divergente sans réponse laisse Créer actif pour envoyer Garder ou Remplacer', () => {
  const demandes: unknown[] = [];
  let alerte: unknown = 'jamais posée';
  const coquille = {
    poserAlerteDePreparation: (element: unknown) => { alerte = element; },
    panneaux: { aAppliquer: { contenu: { prepend() {} } } },
    choisirOnglet() {},
  };
  const creation = monterCreation({ coquille: coquille as never, envoyer: (demande) => demandes.push(demande), nomDuFichier: () => 'Tokens', surCreation() {} });

  creation.recevoirLesPreparations([preparation(() => 'a-creer')] as never);
  assert.notEqual(alerte, null, 'l’alerte de la préparation est posée');
  const voir = comme(alerte).querySelector('[data-action="preparation-voir"]');
  assert.ok(voir);
  voir.clic();
  const body = comme(document.body);
  const creer = () => body.querySelector('[data-action="preparation-creer"]');
  creer()!.clic();
  assert.equal(demandes.length, 1);

  creation.recevoirLeResultat({
    type: 'variables-creees', preparation: 'prep-tag', creees: 4, gardees: 0, sautees: 0, remplacees: 0,
    divergentes: [{ nom: noms[4], vise: 'theme/info/4' }], echecs: [], journal: true, refus: null, collections: [],
  });
  creation.recevoirLesPreparations([preparation((rang) => (rang === 4 ? 'existe-divergente' : 'creee'))] as never);

  // Le faux DOM ne reflète pas `name` en attribut : la case se cherche par ses propriétés.
  const radio = body.querySelectorAll('.feuille-contenu input').find((champ) => (champ as unknown as { name: string }).name === `existante:${noms[4]}` && champ.value === 'remplacer');
  assert.ok(radio, 'la feuille montre Garder / Remplacer');
  radio.checked = true;
  radio.dispatchEvent(new Event('change'));
  const bouton = creer();
  assert.ok(bouton, 'le bouton Créer est là');
  assert.equal(bouton.disabled, false, 'Créer reste actif tant qu’une variable divergente attend une réponse');
  bouton.clic();
  assert.deepEqual(demandes[1], { type: 'creer-variables', preparation: 'prep-tag', reponses: { [`existante:${noms[4]}`]: 'remplacer' } });
});
