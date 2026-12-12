/** Le tableau des changements (P49, lot 4.4) : tête de colonnes, ligne, groupe, et la feuille CSS qui les met en page. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { comme, ElementDeTest, NoeudDeTest, poserLeDom, TexteDeTest } from './aides/domDeTest';
import { creerColonnes, creerGroupeDeChangements, creerLigneDeChangement, creerLigneDeDiff, creerListeDeChangements, creerTeteDeChangements, type LigneDeChangement } from '../src/ui/Changement';

poserLeDom();

const noeud = comme;
const sousNoeuds = (element: ElementDeTest): ElementDeTest[] => element.children;
const classesDe = (element: unknown): string[] => [...comme(element).classes].sort();
const cherche = (element: ElementDeTest, classe: string): ElementDeTest | undefined => element.children.find((enfant) => enfant.classes.has(classe));

/** Le DOM en une chaîne : balise, classes, attributs, texte et enfants. */
function serialiser(element: NoeudDeTest): string {
  if (element instanceof TexteDeTest) return element.data;
  const racine = element as ElementDeTest;
  const balise = racine.tagName.toLowerCase();
  const attributs = [...racine.attributs.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([nom, valeur]) => `${nom}=${valeur}`).join(',');
  return `<${balise}${racine.classes.size ? ` .${[...racine.classes].join('+')}` : ''}${attributs ? ` [${attributs}]` : ''}>${racine.childNodes.map(serialiser).join('')}</${balise}>`;
}

const modifiee: LigneDeChangement = { nature: 'modifiee', signe: 'type-number', nom: 'espace/grand', avant: { texte: '24' }, apres: { texte: '32' } };

test('[P49-4.4] la tête a la colonne Nom, puis Publié et Après la publication dans les colonnes du diff', () => {
  const tete = noeud(creerTeteDeChangements());
  assert.deepEqual(classesDe(tete), ['tete-changements']);
  const [nom, colonnes] = sousNoeuds(tete);
  assert.deepEqual(classesDe(nom), ['colonne-nom']);
  assert.equal(nom.textContent, 'Nom');
  assert.deepEqual(classesDe(colonnes), ['colonnes-tete', 'sans-case']);
  assert.deepEqual(sousNoeuds(colonnes).map((colonne) => colonne.textContent), ['Publié', 'Après la publication']);
  const autre = noeud(creerTeteDeChangements({ nom: 'Name', avant: 'Before', apres: 'After' }));
  assert.deepEqual([sousNoeuds(autre)[0].textContent, ...sousNoeuds(sousNoeuds(autre)[1]).map((colonne) => colonne.textContent)], ['Name', 'Before', 'After']);
});

test('[P49-4.4] une ligne modifiée montre le signe de type, le chemin, l’étiquette de mode, le champ, puis l’ancienne et la nouvelle valeur', () => {
  const ligne = noeud(creerLigneDeChangement({ ...modifiee, mode: 'Sombre', champ: 'taille' }));
  assert.deepEqual(classesDe(ligne), ['ligne-changement']);
  assert.equal(ligne.attributs.get('data-nature'), 'modifiee');
  const [tete, diff] = sousNoeuds(ligne);
  assert.deepEqual(classesDe(tete), ['ligne-changement-tete']);
  const [signe, chemin, mode, champ] = sousNoeuds(tete);
  assert.deepEqual(classesDe(signe), ['signe']);
  assert.ok(signe.innerHTML.includes('<svg'), 'le signe de type est le tracé du kit');
  assert.deepEqual(classesDe(chemin), ['ch']);
  assert.equal(chemin.textContent, 'espace/grand');
  assert.deepEqual([classesDe(mode), mode.textContent], [['chg-mode'], 'Sombre']);
  assert.deepEqual([classesDe(champ), champ.textContent], [['champ-changement'], 'taille']);
  assert.deepEqual(classesDe(diff), ['diff', 'sans-case']);
  const [avant, apres] = sousNoeuds(diff);
  assert.deepEqual([classesDe(avant), classesDe(apres)], [['chemin'], ['chemin-apres']]);
  const [valeurAvant] = sousNoeuds(avant);
  const valeurApres = sousNoeuds(apres).find((enfant) => enfant.classes.has('valeur-changement'))!;
  assert.deepEqual([classesDe(valeurAvant), valeurAvant.textContent], [['seg-ancien', 'valeur-changement'], '24']);
  assert.deepEqual([classesDe(valeurApres), valeurApres.textContent], [['seg-nouveau', 'valeur-changement'], '32']);
});

test('[P49-4.4] sans mode ni champ, la tête de ligne n’a que le signe et le chemin', () => {
  const [tete] = sousNoeuds(noeud(creerLigneDeChangement(modifiee)));
  assert.equal(sousNoeuds(tete).length, 2);
});

test('[P49-4.4] une couleur montre sa pastille avant la valeur', () => {
  const ligne = noeud(creerLigneDeChangement({ nature: 'modifiee', signe: 'type-color', nom: 'texte/fort', avant: { texte: 'gris/900', couleur: '#171717' }, apres: { texte: 'noir', couleur: 'black' } }));
  const [, diff] = sousNoeuds(ligne);
  const [valeurAvant] = sousNoeuds(sousNoeuds(diff)[0]);
  const [pastille] = sousNoeuds(valeurAvant);
  assert.deepEqual(classesDe(pastille), ['puce-couleur']);
  assert.equal(pastille.style.background, '#171717');
  assert.equal(valeurAvant.childNodes[0], pastille, 'la pastille précède le texte');
  assert.equal(valeurAvant.textContent, 'gris/900');
});

test('[P49-4.4] une variable nouvelle a son nom vert et « — » à gauche', () => {
  const ligne = noeud(creerLigneDeChangement({ nature: 'nouvelle', signe: 'type-number', nom: 'rayon/moyen', apres: { texte: '6' } }));
  assert.equal(ligne.attributs.get('data-nature'), 'nouvelle');
  const [tete, diff] = sousNoeuds(ligne);
  const nom = sousNoeuds(sousNoeuds(tete)[1])[0];
  assert.deepEqual([classesDe(nom), nom.textContent], [['seg-nouveau'], 'rayon/moyen']);
  const absente = sousNoeuds(sousNoeuds(diff)[0])[0];
  assert.deepEqual([classesDe(absente), absente.textContent], [['valeur-absente'], '—']);
  assert.deepEqual(classesDe(sousNoeuds(sousNoeuds(diff)[1]).find((enfant) => enfant.classes.has('valeur-changement'))), ['seg-nouveau', 'valeur-changement']);
});

test('[P49-4.4] une variable retirée a son nom rouge barré et « — » à droite', () => {
  const ligne = noeud(creerLigneDeChangement({ nature: 'retiree', signe: 'type-number', nom: 'espace/cran-9', avant: { texte: '36' } }));
  const [tete, diff] = sousNoeuds(ligne);
  const nom = sousNoeuds(sousNoeuds(tete)[1])[0];
  assert.deepEqual([classesDe(nom), nom.textContent], [['seg-ancien'], 'espace/cran-9']);
  const [avant, apres] = sousNoeuds(diff);
  assert.deepEqual(classesDe(sousNoeuds(avant)[0]), ['seg-ancien', 'valeur-changement']);
  const absente = sousNoeuds(apres).find((enfant) => enfant.classes.has('valeur-absente'))!;
  assert.equal(absente.textContent, '—');
});

test('[P49-4.4] un renommage colore le segment qui change et remplace les deux colonnes par « Même valeur »', () => {
  const ligne = noeud(creerLigneDeChangement({ nature: 'renommee', signe: 'type-color', nom: 'bordure/base', ancienNom: 'bordure/defaut' }));
  assert.equal(ligne.attributs.get('data-nature'), 'renommee');
  const [tete, diff] = sousNoeuds(ligne);
  const chemin = sousNoeuds(tete)[1];
  assert.equal(chemin.textContent, 'bordure/defaut base');
  assert.deepEqual(sousNoeuds(chemin).map((segment) => [classesDe(segment), segment.textContent]), [[['seg-ancien'], 'defaut'], [['seg-nouveau'], 'base']]);
  assert.deepEqual(classesDe(diff), ['diff', 'sans-case']);
  assert.equal(diff.childNodes.length, 1);
  const meme = sousNoeuds(diff)[0];
  assert.deepEqual([classesDe(meme), meme.textContent], [['meme-valeur'], 'Même valeur']);
});

test('[P49-4.4] un renommage qui change la profondeur garde chaque segment en couleur', () => {
  const chemin = sousNoeuds(sousNoeuds(noeud(creerLigneDeChangement({ nature: 'renommee', signe: 'type-number', nom: 'a/b/c', ancienNom: 'a/x' })))[0])[1];
  assert.deepEqual(sousNoeuds(chemin).map((segment) => [classesDe(segment), segment.textContent]), [[['seg-ancien'], 'x'], [['seg-nouveau'], 'b'], [['seg-nouveau'], 'c']]);
});

test('[P49-4.4] les libellés viennent de l’appelant, avec les valeurs par défaut du tableau', () => {
  const ligne = noeud(creerLigneDeChangement(
    { nature: 'nouvelle', signe: 'type-number', nom: 'a', apres: { texte: '1' } },
    { memeValeur: 'Same', absent: 'none' },
  ));
  assert.equal(sousNoeuds(sousNoeuds(sousNoeuds(ligne)[1])[0])[0].textContent, 'none');
  const renomme = noeud(creerLigneDeChangement({ nature: 'renommee', signe: 'type-number', nom: 'a', ancienNom: 'b' }, { memeValeur: 'Same' }));
  assert.equal(sousNoeuds(sousNoeuds(renomme)[1])[0].textContent, 'Same');
});

test('[P49-4.4] un groupe a le signe de sa sorte, son nom, son compte à droite, puis ses lignes', () => {
  const groupe = noeud(creerGroupeDeChangements({ nom: 'primitives', signe: 'variable', lignes: [creerLigneDeChangement(modifiee), creerLigneDeChangement(modifiee)] }));
  assert.deepEqual([groupe.tagName, classesDe(groupe)], ['SECTION', ['groupe-changements']]);
  const [intertitre, ...lignes] = sousNoeuds(groupe);
  assert.deepEqual(classesDe(intertitre), ['intertitre']);
  const [signe, titre, compte] = sousNoeuds(intertitre);
  assert.deepEqual([classesDe(signe), titre.tagName, titre.textContent, classesDe(compte), compte.textContent], [['signe'], 'H2', 'primitives', ['nombre'], '2']);
  assert.deepEqual(lignes.map((ligne) => classesDe(ligne)), [['ligne-changement'], ['ligne-changement']]);
  const compteDonne = noeud(creerGroupeDeChangements({ nom: 'brands', signe: 'variable', compte: 44, lignes: [] }));
  assert.equal(cherche(sousNoeuds(compteDonne)[0], 'nombre')?.textContent, '44');
});

test('[P49-4.4] la liste réunit les groupes dans l’élément qui défile', () => {
  const liste = noeud(creerListeDeChangements(creerGroupeDeChangements({ nom: 'a', signe: 'variable', lignes: [] }), creerGroupeDeChangements({ nom: 'b', signe: 'variable', lignes: [] })));
  assert.deepEqual(classesDe(liste), ['liste-changements']);
  assert.equal(sousNoeuds(liste).length, 2);
});

test('[P49-4.4] creerColonnes et creerLigneDeDiff rendent le même DOM qu’avant le tableau', () => {
  assert.equal(serialiser(noeud(creerColonnes('Aujourd’hui', 'Après l’application'))), COLONNES_D_AVANT);
  assert.equal(serialiser(noeud(creerColonnes('A', 'B', { avecCase: false }))), COLONNES_SANS_CASE_D_AVANT);
  assert.equal(serialiser(noeud(creerLigneDeDiff('ancien', 'nouveau'))), DIFF_D_AVANT);
  assert.equal(serialiser(noeud(creerLigneDeDiff('a', 'b', { coche: null, reste: true, regle: true }))), DIFF_SANS_CASE_D_AVANT);
});

const COLONNES_D_AVANT = '<div .colonnes-tete><span></span><span>Aujourd’hui</span><span>Après l’application</span></div>';
const COLONNES_SANS_CASE_D_AVANT = '<div .colonnes-tete+sans-case><span>A</span><span>B</span></div>';
const DIFF_D_AVANT = '<div .diff><input .case></input><span .chemin>ancien</span><span .chemin-apres><span .fleche-ligne>→ </span>nouveau</span></div>';
const DIFF_SANS_CASE_D_AVANT = '<div .diff+sans-case+reste+regle><span .chemin>a</span><span .chemin-apres><span .fleche-ligne>→ </span>b</span></div>';

const dossierUi = path.resolve(__dirname, '..', 'src', 'ui');
const langage = fs.readFileSync(path.join(dossierUi, 'langage.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const socle = fs.readFileSync(path.join(dossierUi, 'socle.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Les déclarations de toutes les règles dont un sélecteur est exactement `selecteur`, ou `null`. */
function regle(feuille: string, selecteur: string): string | null {
  const corps = [...feuille.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((trouve) => trouve[1].split(',').map((morceau) => morceau.trim()).includes(selecteur))
    .map((trouve) => trouve[2]);
  return corps.length > 0 ? corps.join('\n') : null;
}

test('[P49-4.4] la feuille du tableau reprend la grille, l’alignement et les filets de la maquette', () => {
  assert.match(regle(langage, '.tete-changements') ?? '', /grid-template-columns:\s*minmax\(0, 1\.25fr\) minmax\(0, 2fr\)/);
  assert.match(regle(langage, '.ligne-changement') ?? '', /grid-template-columns:\s*minmax\(0, 1\.25fr\) minmax\(0, 2fr\)/);
  assert.match(regle(langage, '.ligne-changement') ?? '', /align-items:\s*center/);
  assert.match(regle(langage, '.ligne-changement') ?? '', /border-top:\s*1px solid var\(--bordure\)/);
  assert.match(regle(langage, '.tete-changements') ?? '', /border-bottom:\s*1px solid var\(--bordure\)/);
  assert.match(regle(langage, '.tete-changements') ?? '', /padding-bottom:\s*var\(--espace-serre\)/);
  assert.match(regle(langage, '.colonne-nom') ?? '', /color:\s*var\(--texte-second\)/);
  assert.match(regle(langage, '.colonne-nom') ?? '', /font-weight:\s*600/);
  assert.match(regle(langage, '.groupe-changements > .intertitre + .ligne-changement') ?? '', /border-top:\s*0/);
  assert.match(regle(langage, '.meme-valeur') ?? '', /grid-column:\s*1 \/ -1/);
  assert.match(regle(langage, '.meme-valeur') ?? '', /color:\s*var\(--texte-second\)/);
  assert.match(regle(langage, '.valeur-absente') ?? '', /color:\s*var\(--texte-second\)/);
  assert.match(regle(langage, '.ligne-changement .chg-mode') ?? '', /font-size:\s*var\(--corps\)/);
  assert.match(regle(langage, '.groupe-changements > .intertitre .nombre') ?? '', /color:\s*var\(--texte-second\)/);
});

test('[P49-4.4] aucune ligne du tableau n’a de fond, quelle que soit sa nature', () => {
  // Les règles dont un sélecteur désigne la ligne elle-même, avec ou sans attribut ou état ; l'étiquette de mode, dans la ligne, garde son fond.
  const regles = [...langage.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selecteurs]) => selecteurs.split(',').some((selecteur) => /\.ligne-changement(\[[^\]]*\]|:[\w-]+)*$/.test(selecteur.trim())));
  assert.ok(regles.length > 0);
  for (const [, selecteur, corps] of regles) assert.doesNotMatch(corps, /\bbackground\b/, selecteur.trim());
  assert.doesNotMatch(langage, /data-nature[^{]*\{[^}]*(fond-succes|fond-danger)/);
});

test('[P49-4.4] la feuille ancrée a le voile en haut, la marge de page, la hauteur fixe et seule la liste défile', () => {
  const voile = regle(socle, '.feuille-voile-haut') ?? '';
  assert.match(voile, /align-items:\s*flex-start/);
  assert.match(voile, /padding:\s*var\(--espace-page\)/);
  const feuille = regle(socle, '.feuille-voile-haut .feuille') ?? '';
  assert.match(feuille, /height:\s*calc\(100vh - 2 \* var\(--espace-page\)\)/);
  assert.match(feuille, /max-height:\s*calc\(100vh - 2 \* var\(--espace-page\)\)/);
  assert.match(feuille, /border-radius:\s*var\(--rayon\)/);
  assert.match(feuille, /border-bottom:\s*1px solid var\(--bordure\)/);
  const corps = regle(socle, '.feuille-voile-haut .feuille-corps') ?? '';
  assert.match(corps, /display:\s*flex/);
  assert.match(corps, /overflow:\s*hidden/);
  assert.match(regle(socle, '.feuille-voile-haut .feuille-corps > *') ?? '', /flex:\s*none/);
  const liste = regle(socle, '.feuille-voile-haut .feuille-corps > .liste-changements') ?? '';
  assert.match(liste, /flex:\s*1/);
  assert.match(liste, /min-height:\s*0/);
  assert.match(regle(langage, '.liste-changements') ?? '', /overflow-y:\s*auto/);
  const pied = regle(socle, '.feuille-voile-haut .feuille-pied p') ?? '';
  assert.match(pied, /margin:\s*0/);
  assert.match(pied, /color:\s*var\(--texte-second\)/);
  assert.match(pied, /font-size:\s*var\(--corps\)/);
});

test('[P49-4.4] la règle sous 520 px de Nomenclature ne change pas', () => {
  const media = /@media \(max-width: 519px\) \{([\s\S]*?)\n\}/.exec(langage)?.[1] ?? '';
  assert.match(media, /\.colonnes-tete \{ display: none; \}/);
  assert.match(media, /\.diff \{ grid-template-columns: 12px minmax\(0, 1fr\); row-gap: 0; \}/);
  assert.match(media, /\.diff\.sans-case \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.doesNotMatch(media, /changement/);
});
