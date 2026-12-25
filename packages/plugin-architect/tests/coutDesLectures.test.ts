/**
 * Les parcours qu'une demande ne refait pas : le jeu d'un maître, l'index du vocabulaire et la page des règles se lisent une fois.
 * Les tests comptent des lectures, jamais un temps.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { creerInventairesDeLaDemande } from 'ucm-plugin-socle/src/composant/analyse/inventaires';
import { extractRules } from 'ucm-plugin-socle/src/composant/contract/extractRules';

import { creerAtelier } from '../src/nomenclature/atelier';
import { moteurDuKit, type Moteur } from '../src/nomenclature/calcul';
import { lireInventaire, type PortDeLecture } from '../src/nomenclature/lecture';
import { lireLesRegles, serialiserRegle } from '../src/nomenclature/regles';
import { lireLesEditionsDesIcones } from '../src/regles';
import { dependancesDeFigma } from '../src/sandbox/analyse';
import { noeud, type NoeudFabrique } from './outils/mondeFabrique';

const globale = globalThis as { figma?: unknown };

test('un jeu local se parcourt une fois, même quand plusieurs de ses variants sont posés', async () => {
  const maitreImbrique = noeud('fleche', 'COMPONENT', { name: 'fleche', remote: false }, []);
  const icones = Array.from({ length: 6 }, (_, rang) => noeud(`icone-${rang}`, 'COMPONENT', { name: `Nom=${rang}`, remote: false }, [
    noeud(`trace-${rang}`, 'INSTANCE', { name: 'trace', getMainComponentAsync: async () => maitreImbrique }, []),
  ]));
  const jeuDIcones = noeud('icones', 'COMPONENT_SET', { name: 'icon', remote: false }, icones);
  let parcours = 0;
  const findAll = jeuDIcones.findAll as (filtre: (n: NoeudFabrique) => boolean) => NoeudFabrique[];
  jeuDIcones.findAll = (filtre: (n: NoeudFabrique) => boolean) => { parcours += 1; return findAll(filtre); };
  const variant = noeud('variant', 'COMPONENT', { name: 'Etat=Repos' }, icones.map((icone, rang) => noeud(`pose-${rang}`, 'INSTANCE', { name: 'icon', getMainComponentAsync: async () => icone }, [])));
  const hote = noeud('hote', 'COMPONENT_SET', { name: 'Carte' }, [variant]);
  const page = noeud('page', 'PAGE', { name: 'Page' }, [hote, jeuDIcones, maitreImbrique]);
  const figma = { currentPage: page, variables: { getLocalVariableCollectionsAsync: async () => [], getLocalVariablesAsync: async () => [] } };
  const precedent = globale.figma;
  globale.figma = figma;
  const lues = await dependancesDeFigma({ cle: 'hote', noeud: hote, noeuds: [] } as never, { figma } as never, creerInventairesDeLaDemande())
    .finally(() => { globale.figma = precedent; });
  assert.equal(parcours, 1);
  assert.deepEqual(lues.maitres.map(({ id, instances }) => [id, instances]), [...icones.map(({ id }) => [id, 1]), ['fleche', 0]]);
  const [premier, second] = lues.maitres;
  assert.deepEqual(second.noeuds, premier.noeuds);
  assert.equal(premier.noeuds.length, 13);
  assert.equal(second.instancesImbriquees, 6, 'chaque maître garde le compte des instances de son jeu');
  assert.equal(lues.imbriqueesNonLues, 0);
});

test('un geste de Nomenclature indexe chaque vocabulaire une fois, de l’essai au recalcul', async () => {
  const stockage = new Map<string, string>();
  const { cle, texte } = serialiserRegle({ type: 'ecriture', ecriture: { groupes: { casse: 'minuscules', separateur: 'tiret' }, variables: { casse: 'minuscules', separateur: 'tiret' } } });
  stockage.set(cle, texte!);
  const lecture = {
    collections: async () => [{ id: 'c', name: 'Composants', remote: false }],
    variables: async () => [{ id: 'v', name: 'Carte/quuxa', variableCollectionId: 'c', remote: false }],
    cibleAlias: () => undefined, protegee: () => false, palette: () => undefined, indecidable: () => false,
  } as unknown as PortDeLecture;
  const inventaire = await lireInventaire(lecture, { pause: async () => {} });
  let index = 0;
  const moteur: Moteur = { ...moteurDuKit, indexerVocabulaire: (vocabulaire) => { index += 1; return moteurDuKit.indexerVocabulaire(vocabulaire); } };
  const atelier = creerAtelier(moteur);
  atelier.executer({ sorte: 'calculer', entree: { generation: 1, inventaire, regles: lireLesRegles(stockage) } } as never, 1);
  index = 0;
  const geste = { type: 'remplacer-par', terme: 'quuxa', par: 'quuxb' };
  const courant = [...stockage];
  const simulee = atelier.executer({ sorte: 'simuler', demande: 1, geste, courant } as never, 1);
  assert.equal(index, 1, 'la simulation essaie et recalcule sur le même index');
  assert.match(JSON.stringify(simulee), /quuxb/);
  const preparee = atelier.executer({ sorte: 'preparer', preparation: { sorte: 'geste', geste }, courant } as never, 1) as unknown as { regles?: unknown };
  assert.ok(preparee.regles);
  atelier.executer({ sorte: 'recalculer', base: 1, regles: preparee.regles } as never, 2);
  assert.equal(index, 1, 'la préparation et le recalcul après écriture reprennent cet index');
});

test('la page des règles se parcourt une fois pour l’hôte, ses pièces et les choix d’icônes', async () => {
  const composant = (id: string, nom: string) => noeud(id, 'COMPONENT', { name: nom, variantProperties: {}, componentPropertyDefinitions: {} }, []);
  const [hote, piece] = [composant('hote', 'Carte'), composant('piece', '.Puce')];
  const page = noeud('page', 'PAGE', { name: 'Page' }, [hote, piece]);
  let parcours = 0;
  const parCriteres = page.findAllWithCriteria as (criteres: { types: string[] }) => NoeudFabrique[];
  page.findAllWithCriteria = (criteres: { types: string[] }) => {
    if (criteres.types.includes('TEXT')) parcours += 1;
    return parCriteres(criteres);
  };
  const inventaires = creerInventairesDeLaDemande();
  for (const proprietaire of [hote, piece]) await extractRules(proprietaire as never, page as never, inventaires);
  const lu = (componentSet: NoeudFabrique, pieces?: Map<string, unknown>) => ({ pourLaPublication: { componentSet, proprietesExposees: [{}], pieces }, rules: { releve: {} } });
  await lireLesEditionsDesIcones(lu(hote, new Map([['piece', lu(piece)]])) as never, inventaires);
  assert.equal(parcours, 1);
});
