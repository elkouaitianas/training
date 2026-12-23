/** Crea un elemento con proprietà e figli. Il testo passa sempre da `textContent`. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<Omit<HTMLElementTagNameMap[K], 'role'>> & { role?: string },
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  const { role, ...rest } = props;
  Object.assign(element, rest);
  if (role) element.setAttribute('role', role);
  element.append(...children);
  return element;
}
