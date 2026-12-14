/**
 * Drill-down helpers. Every summary number, bar or alert links to the thing it counts:
 * `#/page?f=filter` narrows a list, `#/page?at=sectionId` scrolls to (and flashes) a section.
 */
export function hashQuery(): URLSearchParams {
  return new URLSearchParams(location.hash.split('?')[1] ?? '');
}
export const q = (key: string) => hashQuery().get(key) ?? '';
export function to(path: string, params: Record<string, string | number | undefined>): string {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== undefined && v !== '' && p.set(k, String(v)));
  const s = p.toString();
  return `#${path}${s ? `?${s}` : ''}`;
}
/** Change query params of the current page without leaving it. */
export function setQuery(params: Record<string, string | number | undefined>) {
  const path = location.hash.replace(/^#/, '').split('?')[0];
  const cur = Object.fromEntries(hashQuery().entries());
  location.hash = to(path, { ...cur, ...params, at: undefined });
}
export function flashTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.classList.add('dn-flash');
  setTimeout(() => el.classList.remove('dn-flash'), 1400);
  return true;
}
