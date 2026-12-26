import { registerSW } from 'virtual:pwa-register';

// Registers the service worker. When a new version is ready we do NOT reload
// automatically, because that could interrupt a running game. The callback lets
// the UI offer an "Update now" button instead (built properly in Stage 2).
export function setupOffline(onUpdateReady: (apply: () => void) => void, onOfflineReady: () => void) {
  const update = registerSW({
    onNeedRefresh() {
      onUpdateReady(() => update(true));
    },
    onOfflineReady,
  });
}

// Ask the browser not to clear our stored data when space is low (spec §17.2).
export async function requestPersistence(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
