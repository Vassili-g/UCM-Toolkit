/** Harnais de la Préparation des noms de calques : un fichier de composants inventé (`Alert`), son relevé, son catalogue et le double d'écriture. */
import type { CatalogueDeReference, LayerLu, ReleveDeComposant } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { ecrireLeLot } from '../../src/ecriture/liaisons';
import type { PluginMessage } from '../../src/messages';
import { commencerUneAnalyse, retenirLesCorrections } from '../../src/sandbox/analyse';
import type { Contexte } from '../../src/sandbox/contexte';
import { traiterAvec, type Acces } from '../../src/sandbox/preparation';
import { atelierDEcriture } from '../figmaDeTest';

export const PALETTES = ['danger', 'success'];
export const rouge = { r: 1, g: 0, b: 0, a: 1 };
export const reponses = { 'dossier:soft': 'surface' };

/** Un calque de l'atelier dont chaque écriture de `name` entre dans le journal. */
export function calque(a: ReturnType<typeof atelierDEcriture>, id: string, type: string, champs: Record<string, unknown>, parent: Record<string, unknown>) {
  const layer = a.layer(id, type, champs, parent);
  let nom = String(layer.name);
  Object.defineProperty(layer, 'name', { enumerable: true, get: () => nom, set: (suivant: string) => { a.journal.push(`nom:${id}:${suivant}`); nom = suivant; } });
  return layer;
}

/** Le fichier des composants : un jeu à deux variants, chacun avec une frame `Frame 12`, éventuellement sous une instance ou distante. */
export function fichier(options: { distant?: boolean; sousInstance?: boolean } = {}) {
  const a = atelierDEcriture();
  const jeu = a.layer('jeu', 'COMPONENT_SET', { name: 'Alert' });
  const frames = PALETTES.map((palette) => {
    const variant = a.layer(`v-${palette}`, 'COMPONENT', { name: `Palette=${palette}` }, jeu);
    const parent = options.sousInstance ? a.layer(`i-${palette}`, 'INSTANCE', { name: 'Instance' }, variant) : variant;
    return calque(a, `${palette}:f`, 'FRAME', { name: 'Frame 12', ...(options.distant ? { remote: true } : {}) }, parent);
  });
  return { a, frames };
}

export const layer = (id: string, nom: string, type: string, parent: string | null = null): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 },
  peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: rouge }],
  liaisons: [], valeursEnDur: [],
});

/** Le relevé du composant tel que les noms du document le disent. */
export function releve(noms: (palette: string) => string): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'jeu-1', id: 'jeu-1', nom: 'Alert' },
    proprietes: [
      { nom: 'Palette', type: 'VARIANT', valeurs: PALETTES, defaut: 'danger' },
      { nom: 'Style', type: 'VARIANT', valeurs: ['soft'], defaut: 'soft' },
    ],
    variants: PALETTES.map((palette) => ({
      id: palette, nom: palette, valeurs: { Palette: palette, Style: 'soft' }, modesEffectifs: {}, layers: [layer(`${palette}:f`, noms(palette), 'FRAME')],
    })),
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

export function catalogue(): CatalogueDeReference {
  const theme = PALETTES.flatMap((statut) => ['surface/default', 'surface/foreground', 'surface/border', 'solid/default'].map((fin) => `theme/${statut}/soft/${fin}`));
  return {
    version: 1, library: null,
    collections: (['theme', 'layout', 'components'] as const).map((role) => ({
      cle: role, nom: role, role, modes: role === 'components' ? [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] : [], etat: 'lue' as const,
    })),
    variables: theme.map((nom, rang) => ({ cle: `v${rang}`, nom, collection: 'theme', type: 'COLOR' as const, etat: 'presente' as const })),
  };
}

export function banc(monde: ReturnType<typeof fichier>, options: { renommer?: Acces['renommer']; declaration?: boolean } = {}) {
  const stockage = new Map<string, unknown>();
  const envoyes: PluginMessage[] = [];
  const figma = {
    clientStorage: { async getAsync(cle: string) { return stockage.get(cle); }, async setAsync(cle: string, valeur: unknown) { stockage.set(cle, valeur); } },
    root: { getSharedPluginData: (espace: string, cle: string) => (espace === ESPACE_ARCHITECT && cle === CLE_ARCHITECTURE_DU_FICHIER ? texteDeLArchitectureDuFichier(options.declaration ?? true) : '') },
  };
  const contexte: Contexte = { figma: figma as unknown as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  const appels: number[] = [];
  const acces: Acces = {
    catalogue: async () => catalogue(),
    publiees: async () => new Map(PALETTES.map((palette) => [`components/alert/color/badge/${palette}/soft/background`, [`cle-${palette}`]])),
    creer: async () => ({ refus: null, collections: [], etats: {}, echecs: [], divergentes: [], creees: 2, remplacees: 0, gardees: 0, sautees: 0, journal: true }),
    renommer: options.renommer ?? (async (corrections) => { appels.push(corrections.length); return ecrireLeLot(corrections, {}, monde.a.api as never); }),
    fichier: () => ({ nom: 'Composants', cle: 'abc' }),
    identifiant: () => 'prep-1',
    maintenant: () => '2026-12-05T10:00:00.000Z',
  };
  return {
    contexte, envoyes, stockage, appels, traiter: traiterAvec(acces),
    dernier: <T extends PluginMessage['type']>(type: T) => envoyes.filter((m) => m.type === type).at(-1) as Extract<PluginMessage, { type: T }>,
  };
}

export const analyserLeDocument = (b: ReturnType<typeof banc>, noms: (palette: string) => string) => {
  const identite = commencerUneAnalyse('jeu-1', ['jeu'], b.contexte);
  retenirLesCorrections(identite, [], releve(noms));
  return identite;
};
