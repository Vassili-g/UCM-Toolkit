/** La carte du composant cite variantes et layers par `creerMention` : aucune paire « Prop=Valeur » ni « N variants » écrite à la main. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { etatDeCible, detailDeCible, type JeuDeCible, type MorceauDeTexte } from '../src/cible';
import { avecClasse, descendants, Noeud } from '../../plugin-socle/tests/aides/noeudsDeMention';
import { ecrireLaCible, ecrireLesMorceaux } from '../src/ui/components/citations';

const segmentsDe = (mention: Noeud): string[] => mention.enfants.filter((n) => n.classes.has('mention-seg')).map((n) => n.textContent);

const variante = (nom: string, valeurs: string[]) => ({ nom, type: 'VARIANT' as const, valeurs, defaut: valeurs[0]! });
const produit = (proprietes: ReturnType<typeof variante>[]): Record<string, string>[] =>
  proprietes.reduce<Record<string, string>[]>((acc, p) => acc.flatMap((valeurs) => p.valeurs.map((v) => ({ ...valeurs, [p.nom]: v }))), [{}]);
const jeuDe = (proprietes: ReturnType<typeof variante>[], filtre: (v: Record<string, string>) => boolean = () => true): JeuDeCible =>
  ({ proprietes, variants: produit(proprietes).filter(filtre).map((valeurs) => ({ valeurs })) });
const PASTILLE = [variante('Teinte', ['Primaire', 'Neutre', 'Danger']), variante('Forme', ['Ronde', 'Carree']), variante('Etat', ['Repos', 'Survol', 'Inactif']), variante('Taille', ['Petite', 'Moyenne', 'Grande'])];
const ETIQUETTE = [variante('Type', ['Default', 'Info']), variante('Size', ['Default', 'Large'])];

test('une variante de Pastille se cite par une mention du sujet : segments dans l’ordre des propriétés, paire Figma au survol', () => {
  const jeu = jeuDe(PASTILLE);
  const { cible } = etatDeCible([{ type: 'COMPONENT', name: 'Pastille', jeu, variante: { Teinte: 'Primaire', Forme: 'Ronde', Etat: 'Repos', Taille: 'Petite' } }]);
  const nom = new Noeud('div');
  ecrireLaCible(nom as unknown as HTMLElement, cible!.mention);
  const [mention] = nom.enfants;
  assert.ok(mention!.classes.has('mention') && mention!.classes.has('mention-sujet'));
  assert.deepEqual(segmentsDe(mention!), ['Pastille', 'Primaire', 'Ronde', 'Repos', 'Petite']);
  assert.equal(mention!.getAttribute('title'), 'Teinte=Primaire, Forme=Ronde, Etat=Repos, Taille=Petite');
  assert.equal(mention!.balise, 'span', 'une variante seule ne se déplie pas');
});

test('Etiquette écrit Type=Default et Size=Default, jamais Default seul', () => {
  const { cible } = etatDeCible([{ type: 'COMPONENT', name: 'Etiquette', jeu: jeuDe(ETIQUETTE), variante: { Type: 'Default', Size: 'Default' } }]);
  const nom = new Noeud('div');
  ecrireLaCible(nom as unknown as HTMLElement, cible!.mention);
  assert.deepEqual(segmentsDe(nom.enfants[0]!), ['Etiquette', 'Type=Default', 'Size=Default']);
});

test('dix-huit variantes se citent par un bouton dépliable, et sa liste est rendue en frère', () => {
  const jeu = jeuDe(PASTILLE, (v) => v.Forme === 'Ronde' && v.Taille !== 'Grande');
  assert.equal(jeu.variants.length, 18);
  const { cible } = etatDeCible([{ type: 'COMPONENT_SET', name: 'Pastille', jeu }]);
  const nom = new Noeud('div');
  const liste = ecrireLaCible(nom as unknown as HTMLElement, cible!.mention) as unknown as Noeud;
  const [bouton] = nom.enfants;
  assert.equal(bouton!.balise, 'button');
  assert.equal(bouton!.getAttribute('aria-expanded'), 'false');
  assert.match(bouton!.textContent, /18 variantes/);
  assert.ok(liste.classes.has('mention-liste'));
  assert.equal(liste.hidden, true);
  assert.equal(liste.enfants.filter((n) => n.classes.has('mention')).length, 3, 'trois variantes, puis « Voir les 15 autres »');
});

test('un composant sans jeu se cite seul, et une pièce interne prend le rôle de la pièce', () => {
  const nom = new Noeud('div');
  ecrireLaCible(nom as unknown as HTMLElement, etatDeCible([{ type: 'COMPONENT', name: 'Icon' }]).cible!.mention);
  assert.ok(nom.enfants[0]!.classes.has('mention-sujet'));
  const piece = new Noeud('div');
  ecrireLaCible(piece as unknown as HTMLElement, etatDeCible([{ type: 'COMPONENT', name: '.enveloppePastille' }]).cible!.mention);
  assert.ok(piece.enfants[0]!.classes.has('mention-piece'));
});

test('un layer sélectionné se cite par une mention de layer, porteurs compris, signe du type', () => {
  const { cible, raison } = etatDeCible([{ type: 'VECTOR', name: 'Trait', porteurs: ['.enveloppePastille', 'Pictogramme'] }]);
  assert.equal(cible, null);
  const phrase = new Noeud('p');
  ecrireLesMorceaux(phrase as unknown as HTMLElement, raison as MorceauDeTexte[]);
  const [layer] = avecClasse(phrase, 'mention-layer');
  assert.ok(layer!.classes.has('mention'));
  assert.equal(avecClasse(layer!, 'mention-porteur-piece').length, 1);
  assert.equal(avecClasse(layer!, 'mention-porteur-dependance').length, 1);
  assert.equal(avecClasse(layer!, 'mention-signe').length, 3, 'un signe par porteur et un pour le layer');
  assert.match(phrase.textContent, /n’est pas un composant principal/);
});

test('un layer sans porteur se cite seul', () => {
  const { raison } = etatDeCible([{ type: 'FRAME', name: 'Card' }]);
  const phrase = new Noeud('p');
  ecrireLesMorceaux(phrase as unknown as HTMLElement, raison as MorceauDeTexte[]);
  const [layer] = avecClasse(phrase, 'mention-layer');
  assert.equal(avecClasse(layer!, 'mention-signe').length, 1);
  assert.equal(avecClasse(layer!, 'mention-nom')[0]!.textContent, 'Card');
});

test('aucune chaîne « Prop=Valeur » ni « N variants » hors des mentions', () => {
  const etats = [
    etatDeCible([{ type: 'COMPONENT_SET', name: 'Pastille', jeu: jeuDe(PASTILLE) }]),
    etatDeCible([{ type: 'COMPONENT', name: 'Etiquette', jeu: jeuDe(ETIQUETTE), variante: { Type: 'Default', Size: 'Default' } }]),
    etatDeCible([{ type: 'FRAME', name: 'Card' }]),
    etatDeCible([]),
  ];
  for (const etat of etats) {
    const brut = [detailDeCible(etat.cible) ?? '', ...(etat.raison ?? []).flatMap((m) => ('texte' in m ? [m.texte] : []))].join(' ');
    assert.doesNotMatch(brut, /\w=\w/, brut);
    assert.doesNotMatch(brut, /\d+ variants?\b/, brut);
  }
  const source = fs.readFileSync(path.join(__dirname, '../src/cible.ts'), 'utf8');
  assert.doesNotMatch(source.replace(/\/\*[\s\S]*?\*\//g, ''), /\$\{[^}]*\}\s*variants?/, 'cible.ts n’écrit plus « N variants »');
});

test('le détail ne dit que le genre', () => {
  assert.equal(detailDeCible(etatDeCible([{ type: 'COMPONENT_SET', name: 'Pastille', jeu: jeuDe(PASTILLE) }]).cible), 'Component set');
  assert.equal(detailDeCible(etatDeCible([{ type: 'COMPONENT', name: 'Icon' }]).cible), 'Component');
});
