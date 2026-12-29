/**
 * Une collection locale au nom réservé « styles » porte un seul problème. Le sandbox l'envoie deux
 * fois : en conflit de la vue du choix et en point bloquant du contenu construit. La carte de la collection doit le dire une fois.
 * Les messages sont les vrais : `vueDuChoix` et `construireLeContenu` sur la même lecture.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { comme } from '../../plugin-socle/tests/aides/domDeTest';
import { rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { construireLeContenu } from '../src/tokens/contenuConstruit';
import { vueDuChoix } from '../src/tokens/vueDuChoix';
import { TEXTES } from '../src/ui/textes';
import { collection, variable } from './fichierDeVariables';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { monter } from './aides/interfaceMontee';

test('un conflit de nom réservé donne une carte rouge et un point à corriger sur la collection', () => {
  const locale = collection('locale', 'styles', ['Unique']);
  const lecture = lectureDuFichier(avecDesCles({ collections: [locale], variables: [variable(locale, 'valeur', 'taille', 'FLOAT', [18])], textStyles: [] }));
  const releve = releverLesCollections(lecture);
  const etat = rapprocherLeChoix(releve, null);
  const vue = vueDuChoix(lecture, etat);
  const construit = construireLeContenu(lecture, etat, { etat: 'local' });
  // Les deux messages portent bien le même problème.
  assert.equal(vue.conflits.length, 1);
  assert.equal(vue.conflits[0].genre, 'prefixe-reserve');
  assert.equal(construit.bloquants.filter(point => point.titre.includes('nom réservé')).length, 1);

  const t = monter();
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'collections', releve });
  t.recevoir({ type: 'choix', etat, source: 'poste', nonLu: false });
  t.recevoir({ type: 'vue-du-choix', vue });
  t.recevoir({ type: 'contenu-construit', ...construit } as never);

  const carte = comme([...t.vue('tokens').querySelectorAll('.carte')].find(c => c.textContent.includes('styles') && c.querySelector('.case')));
  const rouges = ([...carte.querySelectorAll('.puce-constat')] as unknown as { title: string; classList: { contains(nom: string): boolean } }[])
    .filter(puce => puce.classList.contains('ton-bloquant'));
  const texte = carte.textContent;
  const fois = (phrase: string) => texte.split(phrase).length - 1;
  const consequence = TEXTES.constats.conflit['prefixe-reserve'].consequence;
  assert.deepEqual(
    { cartesDuProbleme: fois(consequence), puce: rouges[0]?.title },
    { cartesDuProbleme: 1, puce: TEXTES.publication.pointsACorriger(1) },
  );
});
