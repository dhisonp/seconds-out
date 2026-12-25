type Kid = Node | string | null | false | undefined | Kid[];
type Props = Record<string, unknown>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'class') e.className = String(v);
    else if (k === 'style') e.style.cssText = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  put(e, kids);
  return e;
}
function put(e: Node, kids: Kid[]): void {
  for (const k of kids) { if (Array.isArray(k)) put(e, k); else if (k || k === '') e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k as Node); }
}
export const fill = (e: Element, ...kids: Kid[]): void => { e.replaceChildren(); put(e, kids); };
export const fmt = (s: string, v: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));
