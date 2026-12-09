/**
 * Génère `CONSTATS-UCM.html`, la page qui montre chaque carte de constat des trois plugins : une par code et genre du catalogue pour
 * Architect, un constat de chaque sorte pour Palettes et l'Exporter. Les données de chaque carte viennent des conversions que le
 * plugin emploie (`architect.ts`, `palettes.ts`, `exporter.ts`). Le navigateur les dessine par `creerCarteDeConstat` du socle, dans un
 * cadre sombre à la largeur du panneau du plugin : le script (`rendu.ts`) est groupé dans la page avec la feuille du socle, qui vit dans
 * l'ombre de chaque cadre pour ne pas toucher la page claire.
 *
 * La page est autonome et n'a autorité sur rien. `genererConstats` ne lit que le dépôt ; seul le lancement par `npm run vues` écrit le
 * fichier. Un `{{nom}}` du gabarit sans valeur fait échouer la génération.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildSync } from 'esbuild';

import { CODES_DES_CONSTATS } from '@ucm-kit/core/controles';
import { erreursDeCarte, objetsRepetes, texteDeLaMention, TYPES_D_ALERTE, type Mention } from '@ucm-kit/core/referentiel';
import { TEXTES_DE_CARTE_FR } from 'ucm-plugin-socle/src/ui/textesDeCarte';

import { TAILLE_ETROITE } from '../../../packages/plugin-architect/src/fenetre';
import { TAILLE_PAR_DEFAUT as TAILLE_DE_L_EXPORTER } from '../../../packages/plugin-exporter/src/fenetre';
import { TAILLE_PAR_DEFAUT as TAILLE_DE_PALETTES } from '../../../packages/plugin-palettes/src/fenetre';
import { cartesDArchitect } from './architect';
import { cartesDeLExporter } from './exporter';
import { cartesDePalettes } from './palettes';
import type { AnomalieDeCarte, CarteDePage, DonneesDeLaPage, IdDePlugin, PluginDePage } from './types';

const dossier = path.dirname(fileURLToPath(import.meta.url));
const racine = path.join(dossier, '..', '..', '..');
export const CHEMIN_DES_CONSTATS = path.join(racine, 'CONSTATS-UCM.html');

const echapper = (texte: string): string => texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const avecCode = (texte: string): string => echapper(texte).replace(/`([^`]+)`/g, '<code>$1</code>');
/** Une donnée de script : le JSON ne ferme jamais la balise `script`. */
const pourLeScript = (donnee: unknown): string => JSON.stringify(donnee).replace(/</g, '\\u003c');
const lire = (...morceaux: string[]): string => readFileSync(path.join(...morceaux), 'utf8').replace(/\r\n/g, '\n');

/** La largeur de la fenêtre de chaque plugin : le cadre d'une carte a celle du panneau, avec la marge de page du socle. */
const LARGEUR_DU_PANNEAU: Readonly<Record<IdDePlugin, number>> = {
  architect: TAILLE_ETROITE.largeur,
  palettes: TAILLE_DE_PALETTES.largeur,
  exporter: TAILLE_DE_L_EXPORTER.largeur,
};

const libelleDuGenre = (genre: string | undefined): string => TYPES_D_ALERTE.find(({ id }) => id === genre)?.libelle ?? '';

const objet = (mention: Mention): string => `${mention.sorte} « ${texteDeLaMention(mention)} »`;

function anomaliesDe(plugin: IdDePlugin, entree: CarteDePage): AnomalieDeCarte[] {
  const base = { plugin, cle: entree.cle, titre: entree.titre };
  return [
    ...objetsRepetes(entree.carte).map((mention): AnomalieDeCarte => ({ ...base, nature: 'objet-repete', detail: objet(mention) })),
    ...erreursDeCarte(entree.carte).map((detail): AnomalieDeCarte => ({ ...base, nature: 'erreur', detail })),
  ];
}

/** Les cartes des trois plugins, ce que le catalogue a de plus qu'elles, et les cartes que les contrôles du kit refusent. */
export function donneesDesConstats(): DonneesDeLaPage {
  const architect = cartesDArchitect();
  const palettes = cartesDePalettes();
  const avecGenre = (cartes: readonly CarteDePage[]): CarteDePage[] => cartes.map((entree) => ({ ...entree, genre: entree.genre ?? entree.carte.tete.gravite }));
  const plugins: PluginDePage[] = [
    {
      id: 'architect', titre: 'UCM Architect', textes: TEXTES_DE_CARTE_FR, cartes: avecGenre(architect.cartes),
      description: 'Une carte par code, genre et forme du catalogue (`packages/kit/src/controles/codes.ts`). Chaque constat passe par la chaîne du panneau, puis par la conversion de sa forme.',
    },
    {
      id: 'palettes', titre: 'UCM Palettes', textes: palettes.textes, cartes: avecGenre(palettes.cartes),
      description: 'Un message de chaque sorte du tableau de couverture de P43, en français, sur une recette de deux palettes.',
    },
    {
      id: 'exporter', titre: 'UCM Exporter', textes: TEXTES_DE_CARTE_FR, cartes: avecGenre(cartesDeLExporter()),
      description: 'Un point du moteur, un constat de collection de chaque genre et une consigne du dépôt.',
    },
  ];
  return {
    plugins,
    sansCarte: architect.sansCarte,
    genresSansCarte: architect.genresSansCarte,
    anomalies: plugins.flatMap((plugin) => plugin.cartes.flatMap((entree) => anomaliesDe(plugin.id, entree))),
  };
}

/** Le script de la page : `rendu.ts` et ce qu'il importe du socle, en une seule fonction immédiate. */
function scriptDeLaPage(): string {
  const { outputFiles } = buildSync({
    entryPoints: [path.join(dossier, 'rendu.ts')], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2020',
    minify: true, charset: 'utf8', legalComments: 'none', logLevel: 'silent',
  });
  return outputFiles[0].text;
}

/**
 * La feuille du socle pour l'ombre d'un cadre : `:root` y devient `:host`, car l'ombre n'a pas de racine de document. Les règles de
 * `html` et `body` ne s'y appliquent pas ; `page.css` pose le fond, la couleur et la taille de texte du cadre.
 */
function feuilleDuSocle(): string {
  const socle = path.join(racine, 'packages', 'plugin-socle', 'src', 'ui');
  const feuille = `${lire(socle, 'socle.css')}\n${lire(socle, 'langage.css')}`;
  if (!/(^|\n):root \{/.test(feuille)) throw new Error('socle.css et langage.css ne déclarent plus leurs variables sur :root (generer-constats.ts, feuilleDuSocle)');
  return feuille.replace(/(^|\n):root \{/g, '$1:host {');
}

const nombre = (n: number, singulier: string, pluriel = `${singulier}s`): string => `${n} ${n === 1 ? singulier : pluriel}`;

function carteHtml(plugin: PluginDePage, entree: CarteDePage, rang: number): string {
  return `<figure class="carte-page" id="${plugin.id}-${rang}" style="--largeur-du-panneau: ${LARGEUR_DU_PANNEAU[plugin.id]}px">
  <figcaption><b>${echapper(entree.titre)}</b><span>${avecCode(entree.origine)}</span></figcaption>
  <div class="carte-hote" data-plugin="${plugin.id}" data-rang="${rang}"></div>
</figure>`;
}

function sectionHtml(plugin: PluginDePage): string {
  const entete = `<h2 id="${plugin.id}">${echapper(plugin.titre)} <span class="doux">${nombre(plugin.cartes.length, 'carte')}, panneau de ${LARGEUR_DU_PANNEAU[plugin.id]} px</span></h2>\n<p>${avecCode(plugin.description)}</p>`;
  if (plugin.id !== 'architect') return `<section class="plugin">\n${entete}\n<div class="cartes">\n${plugin.cartes.map((entree, rang) => carteHtml(plugin, entree, rang)).join('\n')}\n</div>\n</section>`;
  // Architect : les cartes d'un même code se suivent sous le nom du code et ce qu'il contrôle.
  const groupes: { code: string | undefined; rangs: number[] }[] = [];
  plugin.cartes.forEach((entree, rang) => {
    const dernier = groupes.at(-1);
    if (dernier !== undefined && dernier.code === entree.code) dernier.rangs.push(rang);
    else groupes.push({ code: entree.code, rangs: [rang] });
  });
  const corps = groupes.map(({ code, rangs }) => {
    const sens = CODES_DES_CONSTATS.find((entree) => entree.code === code)?.sens;
    const titre = code === undefined ? 'Sans constat' : `<span id="${code}">${code}</span>`;
    return `<h3>${titre}${sens === undefined ? '' : ` <span class="doux">${echapper(sens)}</span>`}</h3>\n<div class="cartes">\n${rangs.map((rang) => carteHtml(plugin, plugin.cartes[rang], rang)).join('\n')}\n</div>`;
  });
  return `<section class="plugin">\n${entete}\n${corps.join('\n')}\n</section>`;
}

function anomaliesHtml(donnees: DonneesDeLaPage): string {
  if (donnees.anomalies.length === 0) return '<p>Aucune carte ne cite un objet deux fois ni ne s’écarte des règles de la carte : `objetsRepetes` et `erreursDeCarte` sont vides sur toute la page.</p>'.replace(/`([^`]+)`/g, '<code>$1</code>');
  const parCarte = new Map<string, AnomalieDeCarte[]>();
  for (const anomalie of donnees.anomalies) parCarte.set(`${anomalie.plugin}|${anomalie.cle}`, [...(parCarte.get(`${anomalie.plugin}|${anomalie.cle}`) ?? []), anomalie]);
  const lignes = [...parCarte.values()].map((liste) => {
    const { plugin, titre, cle } = liste[0];
    const rang = donnees.plugins.find(({ id }) => id === plugin)!.cartes.findIndex((entree) => entree.cle === cle);
    const repetes = liste.filter(({ nature }) => nature === 'objet-repete').map(({ detail }) => echapper(detail));
    const erreurs = liste.filter(({ nature }) => nature === 'erreur').map(({ detail }) => echapper(detail));
    const dits = [...(repetes.length === 0 ? [] : [`cite deux fois ${repetes.join(', ')}`]), ...erreurs];
    return `<li><a href="#${plugin}-${rang}">${echapper(titre)}</a> (${plugin}) : ${dits.join(' ; ')}</li>`;
  });
  return `<p>${nombre(parCarte.size, 'carte cite', 'cartes citent')} un objet deux fois ou s’écarte des règles de la carte.</p>\n<ul>${lignes.join('')}</ul>`;
}

function manquesHtml(donnees: DonneesDeLaPage): string {
  const lignes = [
    ...donnees.sansCarte.map(({ code, raison }) => `<tr><td><code>${code}</code></td><td>Tous les genres</td><td>${avecCode(raison)}</td></tr>`),
    ...donnees.genresSansCarte.map(({ code, genre, raison }) => `<tr><td><code>${code}</code></td><td>${echapper(libelleDuGenre(genre))}</td><td>${avecCode(raison)}</td></tr>`),
  ];
  if (lignes.length === 0) return '<p>Chaque code et chaque genre du catalogue a sa carte.</p>';
  return `<table><tr><th>Code</th><th>Genre</th><th>Raison</th></tr>${lignes.join('')}</table>`;
}

function remplir(gabarit: string, valeurs: Readonly<Record<string, string>>): string {
  const employes = new Set<string>();
  const page = gabarit.replace(/\{\{([\w-]+)\}\}/g, (_, nom: string) => {
    if (!(nom in valeurs)) throw new Error(`Le gabarit des constats demande {{${nom}}}, que generer-constats.ts ne renseigne pas`);
    employes.add(nom);
    return valeurs[nom];
  });
  const inutiles = Object.keys(valeurs).filter((nom) => !employes.has(nom));
  if (inutiles.length > 0) throw new Error(`generer-constats.ts renseigne ${inutiles.join(', ')} que le gabarit n'emploie pas`);
  return page;
}

/** Le contenu exact de `CONSTATS-UCM.html`. */
export function genererConstats(): string {
  const donnees = donneesDesConstats();
  const lignesDeCompte = donnees.plugins.map((plugin) => `<tr><td><a href="#${plugin.id}">${echapper(plugin.titre)}</a></td><td>${plugin.cartes.length}</td><td>${LARGEUR_DU_PANNEAU[plugin.id]} px</td></tr>`).join('');
  const pourLeNavigateur = donnees.plugins.map((plugin) => ({ id: plugin.id, textes: plugin.textes, cartes: plugin.cartes.map(({ carte }) => carte) }));
  return remplir(lire(dossier, 'gabarit.html'), {
    css: lire(dossier, 'page.css'),
    comptes: lignesDeCompte,
    total: String(donnees.plugins.reduce((somme, plugin) => somme + plugin.cartes.length, 0)),
    anomalies: anomaliesHtml(donnees),
    manques: manquesHtml(donnees),
    sections: donnees.plugins.map(sectionHtml).join('\n'),
    donnees: pourLeScript(pourLeNavigateur),
    feuille: feuilleDuSocle(),
    script: scriptDeLaPage(),
  });
}
