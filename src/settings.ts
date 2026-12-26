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
}

export const DEFAULT_SETTINGS: SettingsShape = {
  teams: ['Team 1', 'Team 2'],
  pointsMode: 'level',
  seconds: 0,
  beep: false,
  rounds: DEFAULT_ROUNDS,
  wheelBy: 'type',
};

export async function getSetting<K extends keyof SettingsShape>(key: K): Promise<SettingsShape[K]> {
  const row = await db.settings.get(key);
  return (row?.value as SettingsShape[K] | undefined) ?? DEFAULT_SETTINGS[key];
}

export async function putSetting<K extends keyof SettingsShape>(key: K, value: SettingsShape[K]) {
  await db.settings.put({ key, value, updatedAt: Date.now() });
}

/** A setting as component state, saved on every change. */
export function useSetting<K extends keyof SettingsShape>(key: K): [SettingsShape[K], (v: SettingsShape[K]) => void] {
  const [value, setValue] = useState<SettingsShape[K]>(DEFAULT_SETTINGS[key]);
  useEffect(() => {
    let live = true;
    getSetting(key).then((v) => live && setValue(v)).catch(() => {});
    return () => {
      live = false;
    };
  }, [key]);
  const set = useCallback(
    (v: SettingsShape[K]) => {
      setValue(v);
      void putSetting(key, v);
    },
    [key],
  );
  return [value, set];
}
