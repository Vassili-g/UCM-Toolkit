/** Un nombre entier avec une espace insécable entre les milliers : « 3 211 ». Le sandbox de Figma n'a pas toujours `Intl`. */
export const nombreLisible = (nombre: number): string => String(Math.trunc(nombre)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
