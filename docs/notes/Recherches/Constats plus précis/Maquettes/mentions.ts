// Les mentions de la maquette de P45 : les vraies fonctions du kit et du socle. Depuis la racine : npx esbuild "docs/notes/Recherches/Constats plus précis/Maquettes/mentions.ts" --bundle --format=iife --outfile="docs/notes/Recherches/Constats plus précis/Maquettes/galerie/p45-mentions.js"
import { mentionDeCollection, mentionDeMode, mentionDePalette, mentionDeVariable } from '../../../../../packages/kit/src/referentiel/mentions';
import { creerMention } from '../../../../../packages/plugin-socle/src/ui/Mention';

(window as unknown as { MENTIONS: unknown }).MENTIONS = {
  collection: (nom: string) => creerMention(mentionDeCollection(nom)),
  variable: (collection: string, chemin: string) => creerMention(mentionDeVariable(collection, chemin)),
  mode: (collection: string, mode: string) => creerMention(mentionDeMode([{ collection, mode, modesDeLaCollection: 2, changeLeResultat: true }])!),
  palette: (nom: string, rampe?: readonly string[]) => creerMention(mentionDePalette(nom, rampe ? { rampe } : {})),
};
