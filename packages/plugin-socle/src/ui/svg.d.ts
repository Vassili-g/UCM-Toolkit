/** Un fichier `.svg` importé comme une chaîne : `build/travailleur-ui.cjs` donne à esbuild le chargeur `text` pour `.svg`. */
declare module '*.svg' {
  const source: string;
  export default source;
}
