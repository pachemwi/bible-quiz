// Minimal hash router. Hash URLs work offline and on GitHub Pages without
// server rules, and the phone's Back button moves between screens.
import { useEffect, useState } from 'preact/hooks';

export const ROUTES = ['play', 'bank', 'add', 'results', 'settings', 'game'] as const;
export type Route = (typeof ROUTES)[number];

function current(): Route {
  const r = location.hash.replace(/^#\/?/, '').split('/')[0] as Route;
  return ROUTES.includes(r) ? r : 'play';
}

export function navigate(route: Route, replace = false) {
  const hash = `#/${route}`;
  if (replace) history.replaceState(null, '', hash);
  else location.hash = hash;
  if (replace) window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(current);
  useEffect(() => {
    const on = () => setRoute(current());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
