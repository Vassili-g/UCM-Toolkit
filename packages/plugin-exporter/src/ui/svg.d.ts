/** Un fichier `.svg` importé comme une chaîne : `scripts/build-ui-js.cjs` donne à esbuild le chargeur `text` pour `.svg`. */
declare module '*.svg' {
  const source: string;
  export default source;
}
