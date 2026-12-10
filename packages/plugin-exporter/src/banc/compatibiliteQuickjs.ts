/** QuickJS 0.15 précède Array.at. Cette adaptation sert seulement au banc local, jamais au plugin Figma. */
export function preparerQuickjs(): void {
  if (typeof Array.prototype.at === 'function') return;
  Object.defineProperty(Array.prototype, 'at', { configurable: true, writable: true,
    value(this: ArrayLike<unknown>, position: number) {
      if (this === null || this === undefined) throw new TypeError();
      const objet = Object(this) as ArrayLike<unknown>;
      const longueur = Math.min(Math.max(Math.floor(Number(objet.length) || 0), 0), Number.MAX_SAFE_INTEGER);
      let index = Math.trunc(Number(position)) || 0;
      if (index < 0) index += longueur;
      return index < 0 || index >= longueur ? undefined : objet[index];
    },
  });
}
