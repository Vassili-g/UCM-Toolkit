/** Un élément HTML, sa classe et son texte. Une classe ou un texte vides ne posent rien. */
export function el<K extends keyof HTMLElementTagNameMap>(balise: K, classe = '', texte = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(balise);
  if (classe !== '') element.className = classe;
  if (texte !== '') element.textContent = texte;
  return element;
}
