// Teacher settings stored on the device (spec section 11.6 and 13 "Settings").
import { useCallback, useEffect, useState } from 'preact/hooks';
import { db } from './db/db';
import type { PointsMode } from './engine/teamgame';
import { DEFAULT_ROUNDS, type Round, type WheelBy } from './engine/gamesetup';

export interface SettingsShape {
  teams: string[];
  pointsMode: PointsMode;
  seconds: 0 | 15 | 30 | 60;
  beep: boolean;
  rounds: Round[];
  wheelBy: WheelBy;
  textSize: TextSize;
  theme: Theme;
}

export type TextSize = 'normal' | 'large' | 'xlarge';
export type Theme = 'auto' | 'light' | 'dark';

export const DEFAULT_SETTINGS: SettingsShape = {
  teams: ['Team 1', 'Team 2'],
  pointsMode: 'level',
  seconds: 0,
  beep: false,
  rounds: DEFAULT_ROUNDS,
  wheelBy: 'type',
  textSize: 'normal',
  theme: 'auto',
};

// Every screen using a setting hears about a change made on another screen, so the
// Teams card and the Settings screen always agree.
const CHANGED = 'bq-setting';
type ChangeDetail = { key: keyof SettingsShape; value: unknown };

// The latest value of each setting, so a screen opened straight after a change sees
// it even before the database has finished saving.
const cache = new Map<keyof SettingsShape, unknown>();

export async function getSetting<K extends keyof SettingsShape>(key: K): Promise<SettingsShape[K]> {
  if (cache.has(key)) return cache.get(key) as SettingsShape[K];
  const row = await db.settings.get(key);
  const value = (row?.value as SettingsShape[K] | undefined) ?? DEFAULT_SETTINGS[key];
  if (!cache.has(key)) cache.set(key, value);
  return cache.get(key) as SettingsShape[K];
}

export async function putSetting<K extends keyof SettingsShape>(key: K, value: SettingsShape[K]) {
  cache.set(key, value);
  await db.settings.put({ key, value, updatedAt: Date.now() });
}

function announce(key: keyof SettingsShape, value: unknown) {
  window.dispatchEvent(new CustomEvent<ChangeDetail>(CHANGED, { detail: { key, value } }));
}

/** Text size and colours, applied to <html>. Kept in localStorage too, so the next
 *  start shows the right size and colours before the database has opened. */
export function applyAppearance(textSize: TextSize, theme: Theme) {
  const el = document.documentElement;
  if (textSize === 'normal') delete el.dataset.size;
  else el.dataset.size = textSize;
  if (theme === 'auto') delete el.dataset.theme;
  else el.dataset.theme = theme;
  try {
    localStorage.setItem('bq-appearance', JSON.stringify({ textSize, theme }));
  } catch {
    /* private window or storage blocked: the database still has it */
  }
}

/** A setting as component state, saved on every change. */
export function useSetting<K extends keyof SettingsShape>(key: K): [SettingsShape[K], (v: SettingsShape[K]) => void, boolean] {
  const [value, setValue] = useState<SettingsShape[K]>(() => (cache.has(key) ? (cache.get(key) as SettingsShape[K]) : DEFAULT_SETTINGS[key]));
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let live = true;
    getSetting(key)
      .then((v) => live && setValue(v))
      .catch(() => {})
      .finally(() => live && setLoaded(true));
    const on = (e: Event) => {
      const d = (e as CustomEvent<ChangeDetail>).detail;
      if (d.key === key) setValue(d.value as SettingsShape[K]);
    };
    window.addEventListener(CHANGED, on);
    return () => {
      live = false;
      window.removeEventListener(CHANGED, on);
    };
  }, [key]);
  const set = useCallback(
    (v: SettingsShape[K]) => {
      setValue(v);
      void putSetting(key, v);
      announce(key, v);
    },
    [key],
  );
  return [value, set, loaded];
}

/** After a restore: tell every screen the settings that came back from the file. */
export async function reloadSettings() {
  cache.clear();
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof SettingsShape)[]) announce(key, await getSetting(key));
}
