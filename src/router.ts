// Minimal hash router. Hash URLs work offline and on GitHub Pages without
// server rules, and the phone's Back button moves between screens.
// Form: #/route or #/route/param (for example #/add/OWN-123 to edit a question).
import { useEffect, useState } from 'preact/hooks';

export const ROUTES = ['play', 'bank', 'add', 'results', 'settings', 'game', 'output', 'help'] as const;
export type Route = (typeof ROUTES)[number];

function parse(): { route: Route; param?: string } {
  const [r, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  const route = ROUTES.includes(r as Route) ? (r as Route) : 'play';
  const param = rest.length ? decodeURIComponent(rest.join('/')) : undefined;
  return { route, param };
}

export function navigate(route: Route, replace = false, param?: string) {
  const hash = `#/${route}${param ? '/' + encodeURIComponent(param) : ''}`;
  if (replace) {
    history.replaceState(null, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = hash;
  }
}

export function useRoute(): { route: Route; param?: string } {
  const [state, setState] = useState(parse);
  useEffect(() => {
    const on = () => setState(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return state;
}
